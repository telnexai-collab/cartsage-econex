"""
WhatsApp Bot Router - Receipt Scanning via WhatsApp
With User Tier System & Personalization

Tiers:
- Guest (unregistered): 1 scan/day
- Registered: 5 scans/day  
- Pro: Unlimited scans
"""

import os
import base64
from typing import Optional
from datetime import datetime, timedelta

from fastapi import APIRouter, Form, Response, HTTPException
from twilio.rest import Client
from twilio.twiml.messaging_response import MessagingResponse
import httpx
from dotenv import load_dotenv

from app.core.logging import get_logger
from app.routers.ocr import analyze_with_openrouter

load_dotenv()

router = APIRouter()
logger = get_logger(__name__)

# Twilio config
TWILIO_ACCOUNT_SID = os.getenv("TWILIO_ACCOUNT_SID")
TWILIO_AUTH_TOKEN = os.getenv("TWILIO_AUTH_TOKEN")
TWILIO_WHATSAPP_NUMBER = os.getenv("TWILIO_WHATSAPP_NUMBER", "whatsapp:+14155238886")
SUPABASE_URL = os.getenv("SUPABASE_URL")
SUPABASE_SERVICE_KEY = os.getenv("SUPABASE_SERVICE_ROLE_KEY")

APP_URL = "https://cartsage.vercel.app"  # Will be replaced on deploy

# User tier limits
TIER_LIMITS = {
    "guest": 1,
    "registered": 5,
    "pro": float("inf")
}

# In-memory cache for scan counts (would use Redis in production)
scan_cache = {}


def get_twilio_client():
    """Get authenticated Twilio client."""
    if not TWILIO_ACCOUNT_SID or not TWILIO_AUTH_TOKEN:
        return None
    return Client(TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN)


async def get_supabase_headers():
    if not SUPABASE_SERVICE_KEY:
        return None
    return {
        "apikey": SUPABASE_SERVICE_KEY,
        "Authorization": f"Bearer {SUPABASE_SERVICE_KEY}",
        "Content-Type": "application/json"
    }


async def get_user_by_phone(phone_number: str) -> Optional[dict]:
    """Check if phone is registered in our system."""
    headers = await get_supabase_headers()
    if not headers:
        return None
    
    # Clean phone number
    clean_phone = phone_number.replace("whatsapp:", "").replace("+", "")
    
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            response = await client.get(
                f"{SUPABASE_URL}/rest/v1/profiles",
                headers=headers,
                params={"phone": f"eq.{clean_phone}", "select": "*"}
            )
            if response.status_code == 200 and response.json():
                return response.json()[0]
    except Exception as e:
        logger.warning(f"Could not check user: {e}")
    return None


async def get_scan_count_today(phone_number: str) -> int:
    """Get how many scans this phone has done today."""
    today = datetime.now().date().isoformat()
    key = f"{phone_number}:{today}"
    return scan_cache.get(key, 0)


async def increment_scan_count(phone_number: str):
    """Increment scan count for today."""
    today = datetime.now().date().isoformat()
    key = f"{phone_number}:{today}"
    scan_cache[key] = scan_cache.get(key, 0) + 1


def get_user_tier(user: Optional[dict]) -> str:
    """Determine user tier."""
    if not user:
        return "guest"
    if user.get("is_pro") or user.get("subscription") == "pro":
        return "pro"
    return "registered"


def get_personalized_greeting(user: Optional[dict], phone: str) -> str:
    """Get personalized greeting based on user."""
    if user and user.get("full_name"):
        name = user.get("full_name").split()[0]
        return f"Hey {name}! 👋"
    return "Hey there! 👋"


async def download_media(media_url: str) -> Optional[bytes]:
    """Download media from Twilio with auth."""
    logger.info(f"Downloading media from: {media_url}")
    
    if not media_url:
        logger.error("No media URL provided")
        return None
    
    try:
        async with httpx.AsyncClient(timeout=60.0, follow_redirects=True) as client:
            response = await client.get(
                media_url,
                auth=(TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN),
                headers={"User-Agent": "CartSage-WhatsApp-Bot/1.0"}
            )
            logger.info(f"Media download status: {response.status_code}, size: {len(response.content)} bytes")
            
            if response.status_code == 200:
                return response.content
            else:
                logger.error(f"Failed to download: {response.status_code}")
    except Exception as e:
        logger.error(f"Failed to download media: {e}")
    return None


def format_analysis_response(result: dict, user: Optional[dict]) -> str:
    """Format OCR result with personalization."""
    
    items = result.get("items", [])
    total_co2 = sum(item.get("co2_total", 0) for item in items)
    
    # Personalized header
    if user and user.get("full_name"):
        name = user.get("full_name").split()[0]
        header = f"🌿 *{name}'s Carbon Analysis* 🌿"
    else:
        header = "🌿 *CartSage Carbon Analysis* 🌿"
    
    lines = [
        header,
        "",
        f"📊 *Total Items:* {len(items)}",
        f"🌍 *Carbon Footprint:* {total_co2:.2f} kg CO₂",
        "",
    ]
    
    # Impact equivalent
    if total_co2 < 1:
        impact = f"📱 Like charging {int(total_co2 * 150)} phones"
    elif total_co2 < 5:
        impact = f"🚗 Like driving {int(total_co2 * 4)} km"
    else:
        impact = f"🚗 Equivalent to a {int(total_co2 * 4)} km drive"
    
    lines.append(f"*Impact:* {impact}")
    lines.append("")
    
    # Top 3 items by CO2
    sorted_items = sorted(items, key=lambda x: x.get("co2_total", 0), reverse=True)[:3]
    if sorted_items:
        lines.append("📋 *Top Impact Items:*")
        for item in sorted_items:
            emoji = "🥩" if item.get("category") == "meat" else "🥛" if item.get("category") == "dairy" else "🥬"
            lines.append(f"{emoji} {item['name']}: {item.get('co2_total', 0):.2f} kg")
    
    lines.append("")
    
    # Personalized tip based on items
    has_meat = any(i.get("category") == "meat" for i in items)
    if has_meat:
        lines.append("💡 *Tip:* Try Meatless Mondays to cut your footprint by 20%!")
    else:
        lines.append("💡 *Tip:* Great job! Your cart is already eco-friendly! 🌱")
    
    lines.append("")
    lines.append(f"🔗 Track more at {APP_URL}")
    
    return "\n".join(lines)


def get_limit_exceeded_message(tier: str, scans_today: int) -> str:
    """Message when user exceeds their scan limit."""
    if tier == "guest":
        return (
            "⚠️ *Daily Limit Reached*\n\n"
            "As a guest, you get 1 free scan per day.\n\n"
            "🚀 *Want more scans?*\n"
            f"Register on CartSage for 5 scans/day!\n\n"
            f"👉 {APP_URL}/auth/signup\n\n"
            "Or upgrade to Pro for *unlimited* scans! 💎"
        )
    else:
        return (
            "⚠️ *Daily Limit Reached*\n\n"
            f"You've used all {TIER_LIMITS[tier]} scans for today.\n\n"
            "🔄 Your limit resets at midnight.\n\n"
            "💎 *Upgrade to Pro* for unlimited scans!\n"
            f"👉 {APP_URL}/upgrade"
        )


async def send_typing_indicator(client, to: str, from_: str):
    """Send a typing indicator/processing message."""
    try:
        client.messages.create(
            body="🔄 *Analyzing your receipt...*\n\n_This may take a moment while our AI reads your items_ 🌿",
            from_=from_,
            to=to
        )
    except Exception as e:
        logger.warning(f"Could not send typing indicator: {e}")


@router.post("/webhook", include_in_schema=True)
async def whatsapp_webhook(
    Body: str = Form(""),
    From: str = Form(""),
    To: str = Form(""),
    NumMedia: str = Form("0"),
    MediaUrl0: Optional[str] = Form(None),
    MediaContentType0: Optional[str] = Form(None),
):
    """
    Twilio WhatsApp webhook endpoint with user tiers.
    """
    logger.info(f"WhatsApp message from {From}: {Body[:50] if Body else '[image]'}")
    
    response = MessagingResponse()
    msg = response.message()
    
    # Get user info and tier
    user = await get_user_by_phone(From)
    tier = get_user_tier(user)
    scans_today = await get_scan_count_today(From)
    limit = TIER_LIMITS[tier]
    
    greeting = get_personalized_greeting(user, From)
    
    num_media = int(NumMedia)
    
    # Handle text commands
    if Body.lower().strip() in ["hi", "hello", "hey", "start"]:
        remaining = max(0, limit - scans_today) if limit != float("inf") else "∞"
        msg.body(
            f"{greeting}\n\n"
            "Welcome to *CartSage* 🌿\n\n"
            "📸 Send me a photo of your grocery receipt and I'll analyze your carbon footprint!\n\n"
            f"📊 *Your Status:* {tier.capitalize()}\n"
            f"🔄 *Scans Remaining Today:* {remaining}\n\n"
            "_Just snap a pic and send it here!_"
        )
        return Response(content=str(response), media_type="application/xml")
    
    if Body.lower().strip() == "status":
        remaining = max(0, limit - scans_today) if limit != float("inf") else "∞"
        msg.body(
            f"📊 *Your CartSage Status*\n\n"
            f"👤 *Tier:* {tier.capitalize()}\n"
            f"📸 *Scans Today:* {scans_today}\n"
            f"🔄 *Remaining:* {remaining}\n\n"
            f"{'💎 Upgrade to Pro for unlimited scans!' if tier != 'pro' else '🌟 You have unlimited scans!'}\n"
            f"👉 {APP_URL}"
        )
        return Response(content=str(response), media_type="application/xml")
    
    if num_media == 0:
        msg.body(
            f"{greeting}\n\n"
            "📸 Send me a photo of your grocery receipt to analyze your carbon footprint!\n\n"
            "Type *status* to check your scan limit."
        )
        return Response(content=str(response), media_type="application/xml")
    
    # Check if at limit
    if scans_today >= limit:
        msg.body(get_limit_exceeded_message(tier, scans_today))
        return Response(content=str(response), media_type="application/xml")
    
    # Validate image type
    if MediaContentType0 and not MediaContentType0.startswith("image/"):
        msg.body("❌ Please send an image file (JPG, PNG, etc.)")
        return Response(content=str(response), media_type="application/xml")
    
    # Send processing message
    client = get_twilio_client()
    if client:
        await send_typing_indicator(client, From, TWILIO_WHATSAPP_NUMBER)
    
    try:
        # Download and process image
        image_data = await download_media(MediaUrl0)
        
        if not image_data:
            msg.body("❌ Could not download image. Please try again with a clearer photo.")
            return Response(content=str(response), media_type="application/xml")
        
        image_base64 = base64.b64encode(image_data).decode("utf-8")
        
        # Analyze with OCR
        result = await analyze_with_openrouter(image_base64)
        
        # Increment scan count
        await increment_scan_count(From)
        
        # Format personalized response
        formatted = format_analysis_response(result, user)
        
        # Calculate remaining scans
        remaining = max(0, limit - scans_today - 1) if limit != float("inf") else "∞"
        
        # Add remaining scans info
        if tier != "pro":
            formatted += f"\n\n📊 _Scans remaining today: {remaining}_"
            if remaining == 0:
                formatted += f"\n\n🚀 Want more? Register at {APP_URL}"
        
        # Send via Twilio
        if client:
            client.messages.create(
                body=formatted,
                from_=TWILIO_WHATSAPP_NUMBER,
                to=From
            )
            response = MessagingResponse()
        else:
            msg.body(formatted)
        
    except Exception as e:
        logger.error(f"WhatsApp OCR failed: {e}")
        msg.body("❌ Analysis failed. Please try with a clearer image.")
    
    return Response(content=str(response), media_type="application/xml")


@router.get("/health")
async def whatsapp_health():
    """Check WhatsApp bot configuration."""
    return {
        "status": "healthy" if TWILIO_ACCOUNT_SID else "unconfigured",
        "twilio_configured": bool(TWILIO_ACCOUNT_SID and TWILIO_AUTH_TOKEN),
        "whatsapp_number": TWILIO_WHATSAPP_NUMBER,
        "tiers": TIER_LIMITS
    }


@router.get("/stats/{phone}")
async def get_user_stats(phone: str):
    """Get scan stats for a phone number."""
    scans_today = await get_scan_count_today(phone)
    user = await get_user_by_phone(phone)
    tier = get_user_tier(user)
    limit = TIER_LIMITS[tier]
    
    return {
        "phone": phone,
        "tier": tier,
        "scans_today": scans_today,
        "limit": limit if limit != float("inf") else "unlimited",
        "remaining": max(0, limit - scans_today) if limit != float("inf") else "unlimited"
    }
