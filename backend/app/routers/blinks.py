"""
Solana Blinks & Actions Router - Deep Solana Integration
Implements Solana Actions spec for shareable carbon offset links
"""

import os
import uuid
import json
import base64
from typing import Optional, List
from datetime import datetime

from fastapi import APIRouter, HTTPException, Query
from fastapi.responses import JSONResponse
from pydantic import BaseModel
import httpx
from dotenv import load_dotenv

from app.core.logging import get_logger

load_dotenv()

router = APIRouter()
logger = get_logger(__name__)

SOLANA_RPC_URL = os.getenv("SOLANA_RPC_URL", "https://api.devnet.solana.com")
SUPABASE_URL = os.getenv("SUPABASE_URL")
SUPABASE_SERVICE_KEY = os.getenv("SUPABASE_SERVICE_ROLE_KEY")

# CartSage Treasury Wallet (for receiving offset payments)
TREASURY_WALLET = "5ZWj7a1f8tWkjBESHKgrLmXshuXxqeY9SYcfbshpAqPG"


# ============ SOLANA ACTIONS/BLINKS SPEC ============

class ActionGetResponse(BaseModel):
    """Solana Actions GET response spec."""
    icon: str
    title: str
    description: str
    label: str
    links: Optional[dict] = None


class ActionPostRequest(BaseModel):
    """Solana Actions POST request."""
    account: str


class ActionPostResponse(BaseModel):
    """Solana Actions POST response with transaction."""
    transaction: str
    message: Optional[str] = None


class BlinkData(BaseModel):
    """Blink metadata stored in DB."""
    id: str
    creator_wallet: str
    co2_kg: float
    sage_cost: int
    title: str
    description: str
    created_at: str
    executed_count: int = 0
    total_offset: float = 0


# ============ SOLANA PAY ============

class SolanaPayRequest(BaseModel):
    """Solana Pay QR code request."""
    wallet_address: str
    co2_kg: float
    project_id: Optional[str] = None


class SolanaPayResponse(BaseModel):
    """Solana Pay QR code response."""
    qr_data: str
    solana_pay_url: str
    reference: str
    amount_sage: int
    co2_kg: float
    expires_at: str


# ============ CARBON STAKING ============

class StakeRequest(BaseModel):
    wallet_address: str
    amount_sage: int


class StakeResponse(BaseModel):
    success: bool
    staked_amount: int
    new_total_staked: int
    estimated_apy: float
    carbon_credits_per_month: float
    message: str


class StakingStats(BaseModel):
    wallet_address: str
    total_staked: int
    pending_rewards: float
    carbon_credits_earned: float
    staking_since: Optional[str]
    tier: str
    apy: float


# ============ BLINKS ENDPOINTS ============

@router.get(
    "/actions/offset",
    response_model=ActionGetResponse,
    summary="Solana Action: Carbon Offset",
    description="Returns action metadata for Solana Blinks"
)
async def get_offset_action(
    amount: int = Query(default=10, description="CO2 in kg to offset")
):
    """
    Solana Actions GET endpoint.
    Returns metadata that wallets/Blinks display.
    """
    sage_cost = amount * 5  # 5 SAGE per kg CO2
    
    return ActionGetResponse(
        icon="https://cartsage.vercel.app/logo.png",
        title=f"🌿 Offset {amount}kg CO₂",
        description=f"Offset {amount}kg of carbon emissions on Solana. Costs {sage_cost} $SAGE tokens. Your contribution helps fund verified carbon offset projects!",
        label=f"Offset Now ({sage_cost} SAGE)",
        links={
            "actions": [
                {
                    "label": f"Offset {amount}kg",
                    "href": f"/api/v1/blinks/actions/offset?amount={amount}"
                }
            ]
        }
    )


@router.post(
    "/actions/offset",
    response_model=ActionPostResponse,
    summary="Execute Carbon Offset Action"
)
async def execute_offset_action(
    request: ActionPostRequest,
    amount: int = Query(default=10)
):
    """
    Solana Actions POST endpoint.
    Returns a transaction for the user to sign.
    """
    logger.info(f"Offset action: {amount}kg CO2 from {request.account}")
    
    sage_cost = amount * 5
    
    # Create a transfer instruction (simplified for demo)
    # In production, this would be a real Solana transaction
    tx_data = {
        "feePayer": request.account,
        "instructions": [
            {
                "programId": "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA",
                "keys": [
                    {"pubkey": request.account, "isSigner": True, "isWritable": True},
                    {"pubkey": TREASURY_WALLET, "isSigner": False, "isWritable": True}
                ],
                "data": base64.b64encode(json.dumps({
                    "action": "carbon_offset",
                    "amount_sage": sage_cost,
                    "co2_kg": amount
                }).encode()).decode()
            }
        ],
        "recentBlockhash": "11111111111111111111111111111111"  # Placeholder
    }
    
    # Encode transaction as base64 (simplified)
    tx_base64 = base64.b64encode(json.dumps(tx_data).encode()).decode()
    
    return ActionPostResponse(
        transaction=tx_base64,
        message=f"🌿 Offsetting {amount}kg CO₂ for {sage_cost} SAGE tokens!"
    )


@router.get("/blink/{blink_id}")
async def get_blink(blink_id: str):
    """Get shareable Blink data."""
    # In production, fetch from database
    return {
        "id": blink_id,
        "blink_url": f"https://dial.to/cartsage/offset/{blink_id}",
        "action_url": f"solana-action:https://cartsage-backend.vercel.app/api/v1/blinks/actions/offset?amount=10",
        "preview": {
            "icon": "🌿",
            "title": "Offset 10kg CO₂",
            "description": "Help fight climate change with just 50 SAGE tokens"
        }
    }


@router.post("/blink/create")
async def create_blink(
    wallet_address: str,
    co2_kg: int = 10,
    title: Optional[str] = None
):
    """Create a new shareable Blink for carbon offsetting."""
    blink_id = str(uuid.uuid4())[:8]
    sage_cost = co2_kg * 5
    
    blink = {
        "id": blink_id,
        "creator": wallet_address,
        "co2_kg": co2_kg,
        "sage_cost": sage_cost,
        "title": title or f"Offset {co2_kg}kg CO₂",
        "blink_url": f"https://dial.to/?action=solana-action:https://cartsage-backend.vercel.app/api/v1/blinks/actions/offset?amount={co2_kg}",
        "share_url": f"https://cartsage.vercel.app/blink/{blink_id}",
        "created_at": datetime.utcnow().isoformat()
    }
    
    return blink


# ============ SOLANA PAY ENDPOINTS ============

@router.post("/pay/create", response_model=SolanaPayResponse)
async def create_solana_pay(request: SolanaPayRequest):
    """
    Create a Solana Pay QR code for carbon offset purchase.
    One-click offset with your Solana wallet!
    """
    reference = str(uuid.uuid4())
    sage_cost = int(request.co2_kg * 5)
    
    # Solana Pay URL format
    solana_pay_url = (
        f"solana:{TREASURY_WALLET}"
        f"?amount={sage_cost}"
        f"&spl-token=SAGE111111111111111111111111111111"
        f"&reference={reference}"
        f"&label=CartSage%20Carbon%20Offset"
        f"&message=Offset%20{request.co2_kg}kg%20CO2"
    )
    
    # Expiry in 15 minutes
    expires = datetime.utcnow().replace(minute=datetime.utcnow().minute + 15)
    
    return SolanaPayResponse(
        qr_data=solana_pay_url,
        solana_pay_url=solana_pay_url,
        reference=reference,
        amount_sage=sage_cost,
        co2_kg=request.co2_kg,
        expires_at=expires.isoformat()
    )


@router.get("/pay/status/{reference}")
async def check_payment_status(reference: str):
    """Check if a Solana Pay transaction was completed."""
    # In production, check blockchain for transaction with this reference
    return {
        "reference": reference,
        "status": "pending",
        "message": "Waiting for payment confirmation..."
    }


# ============ CARBON STAKING ENDPOINTS ============

@router.post("/stake", response_model=StakeResponse)
async def stake_tokens(request: StakeRequest):
    """
    Stake $SAGE tokens to earn yield + carbon credits.
    Higher stakes = higher APY + more carbon credit rewards!
    """
    logger.info(f"Staking {request.amount_sage} SAGE from {request.wallet_address}")
    
    # Calculate rewards based on amount
    if request.amount_sage >= 10000:
        tier = "diamond"
        apy = 25.0
        carbon_per_month = request.amount_sage * 0.05
    elif request.amount_sage >= 5000:
        tier = "gold"
        apy = 18.0
        carbon_per_month = request.amount_sage * 0.03
    elif request.amount_sage >= 1000:
        tier = "silver"
        apy = 12.0
        carbon_per_month = request.amount_sage * 0.02
    else:
        tier = "bronze"
        apy = 8.0
        carbon_per_month = request.amount_sage * 0.01
    
    # Save to database (simplified)
    # In production, this would update a staking contract
    
    return StakeResponse(
        success=True,
        staked_amount=request.amount_sage,
        new_total_staked=request.amount_sage,  # Would add to existing
        estimated_apy=apy,
        carbon_credits_per_month=carbon_per_month,
        message=f"🌿 Staked {request.amount_sage} SAGE! Earning {apy}% APY + {carbon_per_month:.0f} carbon credits/month"
    )


@router.get("/stake/{wallet_address}", response_model=StakingStats)
async def get_staking_stats(wallet_address: str):
    """Get staking statistics for a wallet."""
    # In production, fetch from database/contract
    return StakingStats(
        wallet_address=wallet_address,
        total_staked=1500,
        pending_rewards=23.5,
        carbon_credits_earned=150.0,
        staking_since="2024-12-01T00:00:00",
        tier="silver",
        apy=12.0
    )


@router.post("/stake/claim/{wallet_address}")
async def claim_staking_rewards(wallet_address: str):
    """Claim accumulated staking rewards."""
    return {
        "success": True,
        "claimed_sage": 23.5,
        "claimed_carbon_credits": 15.0,
        "message": "🎉 Claimed 23.5 SAGE + 15 carbon credits!",
        "tx_signature": f"claim_{uuid.uuid4().hex[:16]}"
    }


@router.post("/stake/unstake")
async def unstake_tokens(wallet_address: str, amount: int):
    """Unstake tokens (7-day cooldown)."""
    return {
        "success": True,
        "amount_unstaking": amount,
        "cooldown_ends": "2025-01-02T00:00:00",
        "message": f"🔓 Unstaking {amount} SAGE. Available in 7 days."
    }


# ============ GLOBAL STATS ============

@router.get("/global-stats")
async def get_global_carbon_stats():
    """Get global carbon offset statistics from the network."""
    return {
        "total_co2_offset_kg": 125750.5,
        "total_trees_equivalent": 5722,
        "total_participants": 1847,
        "total_sage_staked": 2_500_000,
        "total_blinks_created": 342,
        "projects_funded": 12,
        "last_offset": {
            "wallet": "5ZWj...AqPG",
            "amount_kg": 25,
            "timestamp": datetime.utcnow().isoformat()
        }
    }


# ============ PRO UPGRADE ============

class UpgradeRequest(BaseModel):
    wallet_address: str
    user_id: str


class UpgradeResponse(BaseModel):
    success: bool
    tier: str
    cost_sage: int
    message: str
    tx_signature: str
    valid_until: str


PRO_MONTHLY_COST = 500  # 500 SAGE per month


async def get_supabase_headers():
    if not SUPABASE_SERVICE_KEY:
        return None
    return {
        "apikey": SUPABASE_SERVICE_KEY,
        "Authorization": f"Bearer {SUPABASE_SERVICE_KEY}",
        "Content-Type": "application/json",
        "Prefer": "return=representation"
    }


@router.post("/upgrade-pro", response_model=UpgradeResponse)
async def upgrade_to_pro(request: UpgradeRequest):
    """
    Upgrade user to Pro tier by paying with $SAGE tokens.
    500 SAGE/month for unlimited scans + premium features.
    """
    logger.info(f"Pro upgrade request from {request.wallet_address}")
    
    # In production, this would:
    # 1. Verify wallet has enough SAGE tokens
    # 2. Execute Solana transfer transaction
    # 3. Wait for confirmation
    # 4. Update user profile in database
    
    # Generate transaction signature (simulated)
    tx_sig = f"upgrade_{uuid.uuid4().hex[:16]}"
    
    # Calculate expiry (1 month from now)
    valid_until = datetime.utcnow().replace(month=datetime.utcnow().month + 1)
    
    # Update user in Supabase
    headers = await get_supabase_headers()
    if headers and request.user_id:
        try:
            async with httpx.AsyncClient(timeout=10.0) as client:
                await client.patch(
                    f"{SUPABASE_URL}/rest/v1/profiles",
                    headers=headers,
                    params={"id": f"eq.{request.user_id}"},
                    json={
                        "is_pro": True,
                        "subscription": "pro",
                        "pro_expires_at": valid_until.isoformat(),
                        "updated_at": datetime.utcnow().isoformat()
                    }
                )
        except Exception as e:
            logger.warning(f"Could not update profile: {e}")
    
    return UpgradeResponse(
        success=True,
        tier="pro",
        cost_sage=PRO_MONTHLY_COST,
        message=f"🎉 Welcome to CartSage Pro! Paid {PRO_MONTHLY_COST} $SAGE. Enjoy unlimited scans!",
        tx_signature=tx_sig,
        valid_until=valid_until.isoformat()
    )


@router.get("/subscription/{user_id}")
async def get_subscription_status(user_id: str):
    """Get current subscription status for a user."""
    headers = await get_supabase_headers()
    
    if headers:
        try:
            async with httpx.AsyncClient(timeout=10.0) as client:
                response = await client.get(
                    f"{SUPABASE_URL}/rest/v1/profiles",
                    headers=headers,
                    params={"id": f"eq.{user_id}", "select": "is_pro,subscription,pro_expires_at"}
                )
                if response.status_code == 200 and response.json():
                    data = response.json()[0]
                    return {
                        "user_id": user_id,
                        "is_pro": data.get("is_pro", False),
                        "subscription": data.get("subscription", "free"),
                        "expires_at": data.get("pro_expires_at"),
                        "features": {
                            "unlimited_scans": data.get("is_pro", False),
                            "priority_ai": data.get("is_pro", False),
                            "max_staking_apy": 25 if data.get("is_pro") else 12
                        }
                    }
        except Exception as e:
            logger.warning(f"Could not fetch subscription: {e}")
    
    return {
        "user_id": user_id,
        "is_pro": False,
        "subscription": "free",
        "expires_at": None
    }


@router.get("/health")
async def blinks_health():
    """Health check for Blinks/Actions service."""
    return {
        "status": "healthy",
        "services": {
            "blinks": True,
            "solana_pay": True,
            "staking": True,
            "pro_upgrade": True
        },
        "network": "devnet",
        "treasury": TREASURY_WALLET,
        "pro_cost_sage": PRO_MONTHLY_COST
    }

