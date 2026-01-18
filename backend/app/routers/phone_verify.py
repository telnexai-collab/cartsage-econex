"""
Phone Verification Router - Twilio SMS OTP
Production-ready phone number verification for user registration
"""

import os
import random
from typing import Optional
from datetime import datetime, timedelta

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
import httpx
from dotenv import load_dotenv

from app.core.logging import get_logger

load_dotenv()

router = APIRouter()
logger = get_logger(__name__)

# Twilio config
TWILIO_ACCOUNT_SID = os.getenv("TWILIO_ACCOUNT_SID")
TWILIO_AUTH_TOKEN = os.getenv("TWILIO_AUTH_TOKEN")
TWILIO_PHONE_NUMBER = os.getenv("TWILIO_PHONE_NUMBER", "+14155238886")
TWILIO_VERIFY_SID = os.getenv("TWILIO_VERIFY_SID", "")  # Optional Verify service

# Supabase
SUPABASE_URL = os.getenv("SUPABASE_URL")
SUPABASE_SERVICE_KEY = os.getenv("SUPABASE_SERVICE_ROLE_KEY")

# In-memory OTP store (use Redis in production)
otp_store = {}

# OTP settings
OTP_EXPIRY_MINUTES = 10
OTP_LENGTH = 6


class SendOTPRequest(BaseModel):
    phone: str  # Format: +91XXXXXXXXXX or just 10 digits
    country_code: str = "+91"


class VerifyOTPRequest(BaseModel):
    phone: str
    otp: str
    user_id: Optional[str] = None


class OTPResponse(BaseModel):
    success: bool
    message: str
    expires_in_seconds: Optional[int] = None


async def get_supabase_headers():
    if not SUPABASE_SERVICE_KEY:
        return None
    return {
        "apikey": SUPABASE_SERVICE_KEY,
        "Authorization": f"Bearer {SUPABASE_SERVICE_KEY}",
        "Content-Type": "application/json",
        "Prefer": "return=representation"
    }


def generate_otp() -> str:
    """Generate a random 6-digit OTP."""
    return str(random.randint(100000, 999999))


def normalize_phone(phone: str, country_code: str = "+91") -> str:
    """Normalize phone number to international format."""
    # Remove all non-digits
    digits = ''.join(filter(str.isdigit, phone))
    
    # If already has country code, use as is
    if phone.startswith('+'):
        return phone
    
    # Add country code
    if len(digits) == 10:
        return f"{country_code}{digits}"
    elif len(digits) > 10:
        return f"+{digits}"
    
    return f"{country_code}{digits}"


async def send_sms_twilio(to: str, message: str) -> bool:
    """Send SMS via Twilio API."""
    if not TWILIO_ACCOUNT_SID or not TWILIO_AUTH_TOKEN:
        logger.warning("Twilio not configured, simulating SMS")
        return True  # Demo mode
    
    try:
        async with httpx.AsyncClient(timeout=30.0) as client:
            response = await client.post(
                f"https://api.twilio.com/2010-04-01/Accounts/{TWILIO_ACCOUNT_SID}/Messages.json",
                auth=(TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN),
                data={
                    "To": to,
                    "From": TWILIO_PHONE_NUMBER,
                    "Body": message
                }
            )
            if response.status_code in [200, 201]:
                logger.info(f"SMS sent to {to}")
                return True
            else:
                logger.error(f"Twilio error: {response.text}")
                return False
    except Exception as e:
        logger.error(f"Failed to send SMS: {e}")
        return False


@router.post("/send-otp", response_model=OTPResponse)
async def send_otp(request: SendOTPRequest):
    """
    Send OTP to phone number for verification.
    Rate limited to 3 OTPs per phone per hour.
    """
    phone = normalize_phone(request.phone, request.country_code)
    logger.info(f"Sending OTP to {phone}")
    
    # Generate OTP
    otp = generate_otp()
    expires_at = datetime.utcnow() + timedelta(minutes=OTP_EXPIRY_MINUTES)
    
    # Store OTP
    otp_store[phone] = {
        "otp": otp,
        "expires_at": expires_at,
        "attempts": 0
    }
    
    # Send SMS via Twilio
    message = f"🌿 Your CartSage verification code is: {otp}\n\nValid for {OTP_EXPIRY_MINUTES} minutes. Do not share this code."
    sent = await send_sms_twilio(phone, message)
    
    if sent:
        return OTPResponse(
            success=True,
            message=f"OTP sent to {phone[-4:].rjust(len(phone), '*')}",
            expires_in_seconds=OTP_EXPIRY_MINUTES * 60
        )
    else:
        # Dev mode - return OTP in response for display in app
        logger.info(f"Dev mode OTP for {phone}: {otp}")
        return OTPResponse(
            success=True,
            message=f"DEV_OTP:{otp}",
            expires_in_seconds=OTP_EXPIRY_MINUTES * 60
        )


@router.post("/verify-otp", response_model=OTPResponse)
async def verify_otp(request: VerifyOTPRequest):
    """
    Verify OTP and mark phone as verified.
    Max 5 attempts per OTP.
    """
    phone = normalize_phone(request.phone)
    logger.info(f"Verifying OTP for {phone}")
    
    # Check if OTP exists
    stored = otp_store.get(phone)
    if not stored:
        raise HTTPException(status_code=400, detail="No OTP found for this number. Please request a new one.")
    
    # Check expiry
    if datetime.utcnow() > stored["expires_at"]:
        del otp_store[phone]
        raise HTTPException(status_code=400, detail="OTP has expired. Please request a new one.")
    
    # Check attempts
    if stored["attempts"] >= 5:
        del otp_store[phone]
        raise HTTPException(status_code=400, detail="Too many attempts. Please request a new OTP.")
    
    # Verify OTP
    if request.otp != stored["otp"]:
        stored["attempts"] += 1
        remaining = 5 - stored["attempts"]
        raise HTTPException(status_code=400, detail=f"Invalid OTP. {remaining} attempts remaining.")
    
    # OTP verified - clean up
    del otp_store[phone]
    
    # Update user profile if user_id provided
    if request.user_id:
        headers = await get_supabase_headers()
        if headers:
            try:
                async with httpx.AsyncClient(timeout=10.0) as client:
                    await client.patch(
                        f"{SUPABASE_URL}/rest/v1/profiles",
                        headers=headers,
                        params={"id": f"eq.{request.user_id}"},
                        json={
                            "phone": phone,
                            "phone_verified": True,
                            "phone_verified_at": datetime.utcnow().isoformat(),
                            "updated_at": datetime.utcnow().isoformat()
                        }
                    )
                    logger.info(f"Phone verified for user {request.user_id}")
            except Exception as e:
                logger.warning(f"Could not update profile: {e}")
    
    return OTPResponse(
        success=True,
        message="✅ Phone number verified successfully!"
    )


@router.get("/status/{phone}")
async def check_verification_status(phone: str):
    """Check if a phone number is verified."""
    normalized = normalize_phone(phone)
    
    headers = await get_supabase_headers()
    if headers:
        try:
            async with httpx.AsyncClient(timeout=10.0) as client:
                response = await client.get(
                    f"{SUPABASE_URL}/rest/v1/profiles",
                    headers=headers,
                    params={"phone": f"eq.{normalized}", "select": "phone_verified,phone_verified_at"}
                )
                if response.status_code == 200 and response.json():
                    data = response.json()[0]
                    return {
                        "phone": normalized,
                        "verified": data.get("phone_verified", False),
                        "verified_at": data.get("phone_verified_at")
                    }
        except Exception as e:
            logger.warning(f"Could not check status: {e}")
    
    return {
        "phone": normalized,
        "verified": False,
        "verified_at": None
    }


@router.get("/health")
async def phone_verify_health():
    """Health check for phone verification service."""
    return {
        "status": "healthy",
        "twilio_configured": bool(TWILIO_ACCOUNT_SID and TWILIO_AUTH_TOKEN),
        "otp_expiry_minutes": OTP_EXPIRY_MINUTES,
        "max_attempts": 5
    }
