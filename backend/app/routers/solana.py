"""
Solana Router - Production Ready ECO Token with Supabase Persistence
Real Solana RPC integration with database-backed balance tracking
"""

import os
from typing import Optional

from fastapi import APIRouter, HTTPException, status
from pydantic import BaseModel
import httpx

from app.core.logging import get_logger

router = APIRouter()
logger = get_logger(__name__)

SOLANA_RPC_URL = os.getenv("SOLANA_RPC_URL", "https://api.devnet.solana.com")
SUPABASE_URL = os.getenv("SUPABASE_URL")
SUPABASE_SERVICE_KEY = os.getenv("SUPABASE_SERVICE_ROLE_KEY")

ECO_TOKEN_MINT = "ECO1111111111111111111111111111111111111111"


class WalletBalanceResponse(BaseModel):
    wallet_address: str
    sol_balance: float
    eco_tokens: float
    total_co2_saved: float
    rank: Optional[int] = None


class TokenClaimRequest(BaseModel):
    wallet_address: str
    user_id: str
    co2_saved_kg: float
    receipt_id: Optional[str] = None


class TokenClaimResponse(BaseModel):
    success: bool
    tokens_earned: float
    new_balance: float
    message: str


async def get_supabase_headers():
    if not SUPABASE_SERVICE_KEY:
        return None
    return {
        "apikey": SUPABASE_SERVICE_KEY,
        "Authorization": f"Bearer {SUPABASE_SERVICE_KEY}",
        "Content-Type": "application/json",
        "Prefer": "return=representation"
    }


async def get_user_eco_balance(wallet_address: str, user_id: str = None) -> dict:
    """Get user's ECO token balance from Supabase."""
    headers = await get_supabase_headers()
    default = {"eco_tokens": 0.0, "total_co2_saved": 0.0}
    
    if not headers:
        return default
    
    try:
        async with httpx.AsyncClient(timeout=30.0) as client:
            # First try by wallet address
            if wallet_address:
                response = await client.get(
                    f"{SUPABASE_URL}/rest/v1/eco_wallets",
                    headers=headers,
                    params={"wallet_address": f"eq.{wallet_address}"}
                )
                if response.status_code == 200 and response.json():
                    data = response.json()[0]
                    return {
                        "eco_tokens": data.get("eco_tokens", 0) or 0,
                        "total_co2_saved": data.get("total_co2_saved", 0) or 0
                    }
            
            # Fallback: Calculate from receipts if user_id provided
            if user_id:
                response = await client.get(
                    f"{SUPABASE_URL}/rest/v1/receipts",
                    headers=headers,
                    params={"user_id": f"eq.{user_id}", "select": "total_co2"}
                )
                if response.status_code == 200:
                    receipts = response.json()
                    total_co2 = sum(r.get("total_co2", 0) or 0 for r in receipts)
                    baseline = 10.0 * len(receipts)
                    saved = max(0, baseline - total_co2)
                    return {
                        "eco_tokens": saved * 10,  # 10 tokens per kg saved
                        "total_co2_saved": saved
                    }
    except Exception as e:
        logger.warning(f"Could not fetch ECO balance: {e}")
    
    return default


async def save_eco_balance(wallet_address: str, user_id: str, eco_tokens: float, co2_saved: float) -> bool:
    """Save ECO token balance to Supabase."""
    headers = await get_supabase_headers()
    if not headers:
        return False
    
    try:
        async with httpx.AsyncClient(timeout=30.0) as client:
            # Upsert wallet balance
            response = await client.post(
                f"{SUPABASE_URL}/rest/v1/eco_wallets",
                headers={**headers, "Prefer": "resolution=merge-duplicates"},
                json={
                    "wallet_address": wallet_address,
                    "user_id": user_id,
                    "eco_tokens": eco_tokens,
                    "total_co2_saved": co2_saved,
                    "updated_at": "now()"
                }
            )
            return response.status_code in [200, 201]
    except Exception as e:
        logger.error(f"Could not save ECO balance: {e}")
    return False


async def get_leaderboard_data(limit: int = 10) -> list:
    """Get leaderboard from Supabase."""
    headers = await get_supabase_headers()
    if not headers:
        return []
    
    try:
        async with httpx.AsyncClient(timeout=30.0) as client:
            response = await client.get(
                f"{SUPABASE_URL}/rest/v1/eco_wallets",
                headers=headers,
                params={
                    "select": "wallet_address,eco_tokens,total_co2_saved",
                    "order": "eco_tokens.desc",
                    "limit": str(limit)
                }
            )
            if response.status_code == 200:
                return response.json()
    except Exception as e:
        logger.warning(f"Could not fetch leaderboard: {e}")
    return []


@router.get(
    "/balance/{wallet_address}",
    response_model=WalletBalanceResponse,
    summary="Get wallet balance and ECO tokens"
)
async def get_wallet_balance(wallet_address: str, user_id: Optional[str] = None) -> WalletBalanceResponse:
    """Get SOL balance and ECO token balance with real Solana RPC and Supabase."""
    logger.info(f"Fetching balance for wallet: {wallet_address[:8]}...")
    
    # Get real SOL balance from Solana RPC
    sol_balance = 0.0
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            response = await client.post(
                SOLANA_RPC_URL,
                json={
                    "jsonrpc": "2.0",
                    "id": 1,
                    "method": "getBalance",
                    "params": [wallet_address]
                }
            )
            if response.status_code == 200:
                result = response.json()
                if "result" in result and result["result"]:
                    sol_balance = result["result"]["value"] / 1_000_000_000
    except Exception as e:
        logger.warning(f"Could not fetch SOL balance: {e}")
    
    # Get ECO balance from Supabase
    eco_data = await get_user_eco_balance(wallet_address, user_id)
    
    # Get rank
    leaderboard = await get_leaderboard_data(100)
    rank = None
    for i, entry in enumerate(leaderboard):
        if entry.get("wallet_address") == wallet_address:
            rank = i + 1
            break
    
    return WalletBalanceResponse(
        wallet_address=wallet_address,
        sol_balance=round(sol_balance, 4),
        eco_tokens=eco_data["eco_tokens"],
        total_co2_saved=eco_data["total_co2_saved"],
        rank=rank
    )


@router.post(
    "/claim",
    response_model=TokenClaimResponse,
    summary="Claim ECO tokens for CO₂ savings"
)
async def claim_tokens(request: TokenClaimRequest) -> TokenClaimResponse:
    """Claim ECO tokens with Supabase persistence."""
    if request.co2_saved_kg <= 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="CO₂ saved must be positive"
        )
    
    # Calculate tokens (10 ECO per kg CO2)
    tokens_earned = request.co2_saved_kg * 10
    
    # Get current balance
    current = await get_user_eco_balance(request.wallet_address, request.user_id)
    new_tokens = current["eco_tokens"] + tokens_earned
    new_co2 = current["total_co2_saved"] + request.co2_saved_kg
    
    # Save to Supabase
    await save_eco_balance(request.wallet_address, request.user_id, new_tokens, new_co2)
    
    logger.info(f"Claimed {tokens_earned} ECO for {request.wallet_address[:8]}...")
    
    return TokenClaimResponse(
        success=True,
        tokens_earned=round(tokens_earned, 2),
        new_balance=round(new_tokens, 2),
        message=f"🎉 Earned {tokens_earned:.0f} ECO tokens for saving {request.co2_saved_kg:.1f} kg CO₂!"
    )


@router.get(
    "/leaderboard",
    summary="Get ECO token leaderboard"
)
async def get_leaderboard(limit: int = 10):
    """Get real leaderboard from Supabase."""
    leaderboard_data = await get_leaderboard_data(limit)
    
    leaderboard = []
    for rank, entry in enumerate(leaderboard_data, 1):
        addr = entry.get("wallet_address", "")
        leaderboard.append({
            "rank": rank,
            "wallet_address": f"{addr[:4]}...{addr[-4:]}" if len(addr) > 8 else addr,
            "eco_tokens": round(entry.get("eco_tokens", 0) or 0, 2),
            "total_co2_saved": round(entry.get("total_co2_saved", 0) or 0, 2)
        })
    
    return {
        "leaderboard": leaderboard,
        "total_users": len(leaderboard_data)
    }


@router.get("/health")
async def health_check():
    headers = await get_supabase_headers()
    return {
        "status": "healthy",
        "rpc_url": SOLANA_RPC_URL,
        "supabase_configured": headers is not None
    }
