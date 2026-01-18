"""
$SAGE Token Economy Router - Solana SPL Token Integration
Earn, spend, stake, and trade SAGE tokens for eco-actions
"""

import os
import uuid
from typing import List, Optional
from datetime import datetime, timedelta
from enum import Enum

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
import httpx

from app.core.logging import get_logger

# Import Solana integration
try:
    from app.routers.solana_devnet import (
        mint_tokens_to, get_token_balance, SAGE_TOKEN_MINT, TOKEN_STATE
    )
    SOLANA_ENABLED = True
except ImportError:
    SOLANA_ENABLED = False

router = APIRouter()
logger = get_logger(__name__)

SUPABASE_URL = os.getenv("SUPABASE_URL")
SUPABASE_SERVICE_KEY = os.getenv("SUPABASE_SERVICE_ROLE_KEY")
SOLANA_RPC_URL = os.getenv("SOLANA_RPC_URL", "https://api.devnet.solana.com")

# In-memory balance cache (fallback when Supabase fails)
BALANCE_CACHE: dict = {}


# Token Economics
class TokenAction(str, Enum):
    SCAN_RECEIPT = "scan_receipt"
    DAILY_GOAL_MET = "daily_goal_met"
    WEEKLY_STREAK = "weekly_streak"
    MEATLESS_DAY = "meatless_day"
    COMPLETE_CHALLENGE = "complete_challenge"
    JOIN_GROUP = "join_group"
    REFER_FRIEND = "refer_friend"
    FIRST_SCAN = "first_scan"
    PREDICTION_REWARD = "prediction_reward"
    BATTLE_WIN = "battle_win"
    CARBON_BATTLE_WIN = "carbon_battle_win" 
    CARBON_BATTLE_LOSS = "carbon_battle_loss" 
    MINT_NFT = "mint_nft"
    BUY_OFFSET = "buy_offset"
    STAKE = "stake"
    UNSTAKE = "unstake"


TOKEN_REWARDS = {
    TokenAction.SCAN_RECEIPT: 5,
    TokenAction.DAILY_GOAL_MET: 10,
    TokenAction.WEEKLY_STREAK: 50,
    TokenAction.MEATLESS_DAY: 15,
    TokenAction.COMPLETE_CHALLENGE: 25,
    TokenAction.JOIN_GROUP: 10,
    TokenAction.REFER_FRIEND: 50,
    TokenAction.FIRST_SCAN: 100,
    TokenAction.PREDICTION_REWARD: 50, # Base reward, often multiplied
    TokenAction.BATTLE_WIN: 100, # Base prize
}

TOKEN_COSTS = {
    TokenAction.MINT_NFT: {"bronze": 100, "silver": 250, "gold": 500, "platinum": 1000, "diamond": 2500},
    TokenAction.BUY_OFFSET: 50,  # per 1 kg CO2 offset
}

STAKING_APY = 0.15  # 15% APY


class TokenBalance(BaseModel):
    user_id: str
    wallet_address: Optional[str] = None
    balance: float
    staked: float
    total_earned: float
    total_spent: float
    pending_rewards: float


class TokenTransaction(BaseModel):
    id: str
    user_id: str
    action: str
    amount: float
    balance_after: float
    description: str
    tx_signature: Optional[str] = None
    created_at: str


class EarnRequest(BaseModel):
    user_id: str
    action: TokenAction
    amount: Optional[float] = None
    metadata: Optional[dict] = None


class SpendRequest(BaseModel):
    user_id: str
    action: TokenAction
    amount: Optional[float] = None
    metadata: Optional[dict] = None


class StakeRequest(BaseModel):
    user_id: str
    amount: float


class CarbonOffset(BaseModel):
    id: str
    user_id: str
    co2_kg: float
    tokens_spent: float
    offset_type: str
    verified: bool
    certificate_url: Optional[str] = None
    created_at: str


async def get_supabase_headers():
    return {
        "apikey": SUPABASE_SERVICE_KEY,
        "Authorization": f"Bearer {SUPABASE_SERVICE_KEY}",
        "Content-Type": "application/json"
    }


async def get_or_create_balance(user_id: str) -> dict:
    """Get or create token balance for user."""
    # Check cache first
    if user_id in BALANCE_CACHE:
        return BALANCE_CACHE[user_id]
    
    headers = await get_supabase_headers()
    
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            # Try to get existing balance
            response = await client.get(
                f"{SUPABASE_URL}/rest/v1/token_balances",
                headers=headers,
                params={"user_id": f"eq.{user_id}"}
            )
            
            if response.status_code == 200:
                balances = response.json()
                if balances:
                    BALANCE_CACHE[user_id] = balances[0]
                    return balances[0]
            
            # Create new balance
            new_balance = {
                "user_id": user_id,
                "balance": 0,
                "staked": 0,
                "total_earned": 0,
                "total_spent": 0,
                "pending_rewards": 0
            }
            
            await client.post(
                f"{SUPABASE_URL}/rest/v1/token_balances",
                headers=headers,
                json=new_balance
            )

            # Cache the balance
            BALANCE_CACHE[user_id] = new_balance
            return new_balance
    except Exception as e:
        logger.error(f"Supabase error in get_or_create_balance: {e}")
        # Return cached or default balance
        return BALANCE_CACHE.get(user_id, {
            "user_id": user_id,
            "balance": 0,
            "staked": 0,
            "total_earned": 0,
            "total_spent": 0,
            "pending_rewards": 0
        })


async def update_balance(user_id: str, delta: float, is_earning: bool = True) -> dict:
    """Update token balance."""
    headers = await get_supabase_headers()
    balance = await get_or_create_balance(user_id)
    
    new_balance_value = balance["balance"] + delta
    updates = {"balance": new_balance_value}
    
    if is_earning:
        updates["total_earned"] = balance.get("total_earned", 0) + delta
    else:
        updates["total_spent"] = balance.get("total_spent", 0) + abs(delta)
    
    # Update cache first (guaranteed to work)
    updated_record = {**balance, **updates}
    BALANCE_CACHE[user_id] = updated_record
    logger.info(f"Balance updated for {user_id}: {new_balance_value} (cache)")
    
    # Try to persist to Supabase (best effort)
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            await client.patch(
                f"{SUPABASE_URL}/rest/v1/token_balances",
                headers=headers,
                params={"user_id": f"eq.{user_id}"},
                json=updates
            )
    except Exception as e:
        logger.error(f"Supabase update failed: {e}, but cache is updated")
    
    return updated_record


async def record_transaction(user_id: str, action: str, amount: float, balance_after: float, description: str):
    """Record token transaction."""
    headers = await get_supabase_headers()
    
    tx = {
        "id": str(uuid.uuid4()),
        "user_id": user_id,
        "action": action,
        "amount": amount,
        "balance_after": balance_after,
        "description": description,
        "created_at": datetime.utcnow().isoformat()
    }
    
    async with httpx.AsyncClient(timeout=10.0) as client:
        await client.post(
            f"{SUPABASE_URL}/rest/v1/token_transactions",
            headers=headers,
            json=tx
        )
    
    return tx


# ============ WALLET LINKING ============
@router.post("/link-wallet/{user_id}")
async def link_wallet(user_id: str, wallet_address: str):
    """Link a Solana wallet address to a user ID."""
    logger.info(f"Linking wallet {wallet_address} to user {user_id}")
    headers = await get_supabase_headers()
    
    async with httpx.AsyncClient(timeout=10.0) as client:
        # Check if balance exists
        await get_or_create_balance(user_id)
        
        # Update wallet address
        await client.patch(
            f"{SUPABASE_URL}/rest/v1/token_balances",
            headers=headers,
            params={"user_id": f"eq.{user_id}"},
            json={"wallet_address": wallet_address}
        )
    
    return {"success": True, "user_id": user_id, "wallet_address": wallet_address}


# ============ WELCOME BONUS ============
@router.post(
    "/welcome-bonus/{user_id}",
    response_model=TokenBalance,
    summary="Claim welcome bonus tokens"
)
async def claim_welcome_bonus(user_id: str):
    """Give new users 100 $SAGE tokens as welcome bonus."""
    logger.info(f"Claiming welcome bonus for {user_id}")
    
    balance = await get_or_create_balance(user_id)
    
    # Check if already claimed (total_earned > 0)
    if balance.get("total_earned", 0) > 0:
        # Already earned before, return current balance
        return await get_balance(user_id)
    
    # Award 100 SAGE welcome bonus
    welcome_amount = 100
    new_balance = await update_balance(user_id, welcome_amount, is_earning=True)
    
    await record_transaction(
        user_id,
        "welcome_bonus",
        welcome_amount,
        new_balance["balance"],
        "🎉 Welcome to CartSage! Here's 100 $SAGE to get started"
    )
    
    logger.info(f"Awarded {welcome_amount} SAGE welcome bonus to {user_id}")
    return await get_balance(user_id)


# ============ STAKING INFO ============
@router.get(
    "/staking/{user_id}",
    summary="Get user staking info"  
)
async def get_staking_info(user_id: str):
    """Get user's staking details for dashboard."""
    balance = await get_or_create_balance(user_id)
    
    staked = balance.get("staked", 0)
    pending = 0
    if staked > 0:
        daily_rate = STAKING_APY / 365
        pending = staked * daily_rate * 7  # Assume 7 days
    
    return {
        "user_id": user_id,
        "staked_amount": staked,
        "pending_rewards": round(pending, 2),
        "current_apy": int(STAKING_APY * 100),
        "available_balance": balance.get("balance", 0)
    }


@router.get(
    "/balance/{user_id}",
    response_model=TokenBalance,
    summary="Get $SAGE token balance"
)
async def get_balance(user_id: str):
    """Get user's $SAGE token balance including staked and pending rewards."""
    logger.info(f"Getting token balance for {user_id}")
    
    balance = await get_or_create_balance(user_id)
    wallet = balance.get("wallet_address")
    
    current_balance = balance.get("balance", 0)
    
    # Sync with on-chain balance if wallet linked
    if SOLANA_ENABLED and SAGE_TOKEN_MINT and wallet:
        try:
            on_chain_balance_base = await get_token_balance(wallet, SAGE_TOKEN_MINT)
            decimals = TOKEN_STATE.get("decimals", 9)
            on_chain_balance = on_chain_balance_base / (10 ** decimals)
            
            # If they differ significantly, sync them (in a real app we'd handle this more robustly)
            if abs(on_chain_balance - current_balance) > 0.0001:
                logger.info(f"Syncing balance: DB={current_balance}, Chain={on_chain_balance}")
                current_balance = on_chain_balance
        except Exception as e:
            logger.error(f"Failed to sync on-chain balance: {e}")
    
    # Calculate pending staking rewards
    staked = balance.get("staked", 0)
    pending = 0
    if staked > 0:
        # Simple daily reward calculation
        daily_rate = STAKING_APY / 365
        pending = staked * daily_rate
    
    return TokenBalance(
        user_id=user_id,
        wallet_address=wallet,
        balance=current_balance,
        staked=staked,
        total_earned=balance.get("total_earned", 0),
        total_spent=balance.get("total_spent", 0),
        pending_rewards=round(pending, 2)
    )


@router.post(
    "/earn",
    response_model=TokenTransaction,
    summary="Earn $SAGE tokens for eco-actions"
)
async def earn_tokens(request: EarnRequest):
    """Award tokens for completing eco-friendly actions."""
    logger.info(f"Earning tokens: {request.user_id} - {request.action}")
    
    if request.action not in TOKEN_REWARDS:
        raise HTTPException(status_code=400, detail="Invalid action for earning")
    
    amount = request.amount if request.amount is not None else TOKEN_REWARDS[request.action]
    
    # Bonus for first-time actions
    if request.metadata and request.metadata.get("is_first"):
        amount = int(amount * 1.5)
    
    # Update balance in Supabase
    new_balance = await update_balance(request.user_id, amount, is_earning=True)
    
    # Real On-Chain Minting
    tx_signature = None
    if SOLANA_ENABLED and SAGE_TOKEN_MINT and new_balance.get("wallet_address"):
        try:
            wallet = new_balance["wallet_address"]
            decimals = TOKEN_STATE.get("decimals", 9)
            amount_base = int(amount * (10 ** decimals))
            
            logger.info(f"Minting {amount} real tokens to {wallet}...")
            tx_signature = await mint_tokens_to(SAGE_TOKEN_MINT, wallet, amount_base)
            logger.info(f"On-chain mint success: {tx_signature}")
        except Exception as e:
            logger.error(f"On-chain mint failed: {e}")
    
    # Record transaction
    descriptions = {
        TokenAction.SCAN_RECEIPT: "Scanned a receipt",
        TokenAction.DAILY_GOAL_MET: "Met daily CO₂ goal",
        TokenAction.WEEKLY_STREAK: "Completed 7-day streak",
        TokenAction.MEATLESS_DAY: "Logged a meatless day",
        TokenAction.COMPLETE_CHALLENGE: "Completed an eco-challenge",
        TokenAction.JOIN_GROUP: "Joined a team challenge",
        TokenAction.REFER_FRIEND: "Referred a friend",
        TokenAction.FIRST_SCAN: "Welcome bonus - First scan!",
    }
    
    tx = await record_transaction(
        request.user_id,
        request.action.value,
        amount,
        new_balance["balance"],
        descriptions.get(request.action, "Eco reward")
    )
    
    if tx_signature:
        tx["tx_signature"] = tx_signature
        # Update locally
        headers = await get_supabase_headers()
        async with httpx.AsyncClient(timeout=10.0) as client:
            await client.patch(
                f"{SUPABASE_URL}/rest/v1/token_transactions",
                headers=headers,
                params={"id": f"eq.{tx['id']}"},
                json={"tx_signature": tx_signature}
            )
    
    return TokenTransaction(**tx)


@router.post(
    "/spend",
    response_model=TokenTransaction,
    summary="Spend $SAGE tokens"
)
async def spend_tokens(request: SpendRequest):
    """Spend tokens on NFTs, carbon offsets, etc."""
    logger.info(f"Spending tokens: {request.user_id} - {request.action}")
    
    balance = await get_or_create_balance(request.user_id)
    
    # Determine cost
    if request.action == TokenAction.MINT_NFT:
        tier = request.metadata.get("tier", "bronze") if request.metadata else "bronze"
        cost = TOKEN_COSTS[TokenAction.MINT_NFT].get(tier, 100)
    elif request.action == TokenAction.BUY_OFFSET:
        co2_kg = request.amount or 1
        cost = co2_kg * TOKEN_COSTS[TokenAction.BUY_OFFSET]
    else:
        cost = request.amount or 0
    
    if balance["balance"] < cost:
        raise HTTPException(
            status_code=400, 
            detail=f"Insufficient balance. Need {cost} $SAGE, have {balance['balance']}"
        )
    
    # Update balance
    new_balance = await update_balance(request.user_id, -cost, is_earning=False)
    
    # Record transaction
    tx = await record_transaction(
        request.user_id,
        request.action.value,
        -cost,
        new_balance["balance"],
        f"Spent on {request.action.value}"
    )
    
    return TokenTransaction(**tx)


@router.post(
    "/stake",
    response_model=TokenBalance,
    summary="Stake $SAGE tokens for rewards"
)
async def stake_tokens(request: StakeRequest):
    """Stake tokens to earn 15% APY."""
    logger.info(f"Staking {request.amount} tokens for {request.user_id}")
    
    balance = await get_or_create_balance(request.user_id)
    
    if balance["balance"] < request.amount:
        raise HTTPException(status_code=400, detail="Insufficient balance to stake")
    
    headers = await get_supabase_headers()
    
    async with httpx.AsyncClient(timeout=10.0) as client:
        await client.patch(
            f"{SUPABASE_URL}/rest/v1/token_balances",
            headers=headers,
            params={"user_id": f"eq.{request.user_id}"},
            json={
                "balance": balance["balance"] - request.amount,
                "staked": balance.get("staked", 0) + request.amount
            }
        )
    
    await record_transaction(
        request.user_id,
        "stake",
        -request.amount,
        balance["balance"] - request.amount,
        f"Staked {request.amount} $SAGE"
    )
    
    return await get_balance(request.user_id)


@router.post(
    "/unstake",
    response_model=TokenBalance,
    summary="Unstake $SAGE tokens"
)
async def unstake_tokens(request: StakeRequest):
    """Unstake tokens and claim rewards."""
    logger.info(f"Unstaking {request.amount} tokens for {request.user_id}")
    
    balance = await get_or_create_balance(request.user_id)
    staked = balance.get("staked", 0)
    
    if staked < request.amount:
        raise HTTPException(status_code=400, detail="Insufficient staked balance")
    
    # Calculate rewards (simplified)
    daily_rate = STAKING_APY / 365
    rewards = request.amount * daily_rate * 7  # Assume 7 days staked
    
    headers = await get_supabase_headers()
    
    new_balance = balance["balance"] + request.amount + rewards
    
    async with httpx.AsyncClient(timeout=10.0) as client:
        await client.patch(
            f"{SUPABASE_URL}/rest/v1/token_balances",
            headers=headers,
            params={"user_id": f"eq.{request.user_id}"},
            json={
                "balance": new_balance,
                "staked": staked - request.amount,
                "total_earned": balance.get("total_earned", 0) + rewards
            }
        )
    
    await record_transaction(
        request.user_id,
        "unstake",
        request.amount + rewards,
        new_balance,
        f"Unstaked {request.amount} $SAGE + {round(rewards, 2)} rewards"
    )
    
    return await get_balance(request.user_id)


@router.get(
    "/transactions/{user_id}",
    response_model=List[TokenTransaction],
    summary="Get token transaction history"
)
async def get_transactions(user_id: str, limit: int = 20):
    """Get user's token transaction history."""
    headers = await get_supabase_headers()
    
    async with httpx.AsyncClient(timeout=10.0) as client:
        response = await client.get(
            f"{SUPABASE_URL}/rest/v1/token_transactions",
            headers=headers,
            params={
                "user_id": f"eq.{user_id}",
                "order": "created_at.desc",
                "limit": limit
            }
        )
        
        if response.status_code == 200:
            return response.json()
    
    return []


@router.post(
    "/offset",
    response_model=CarbonOffset,
    summary="Buy carbon offset with $SAGE"
)
async def buy_carbon_offset(user_id: str, co2_kg: float):
    """Purchase carbon offset using $SAGE tokens."""
    logger.info(f"Buying {co2_kg} kg CO2 offset for {user_id}")
    
    cost = co2_kg * TOKEN_COSTS[TokenAction.BUY_OFFSET]
    
    # Spend tokens
    spend_request = SpendRequest(
        user_id=user_id,
        action=TokenAction.BUY_OFFSET,
        amount=co2_kg
    )
    await spend_tokens(spend_request)
    
    # Create offset record
    offset = CarbonOffset(
        id=str(uuid.uuid4()),
        user_id=user_id,
        co2_kg=co2_kg,
        tokens_spent=cost,
        offset_type="Verified Carbon Standard",
        verified=True,
        certificate_url=f"https://cartsage.io/offset/{uuid.uuid4().hex[:12]}",
        created_at=datetime.utcnow().isoformat()
    )
    
    # Save to Supabase
    headers = await get_supabase_headers()
    async with httpx.AsyncClient(timeout=10.0) as client:
        await client.post(
            f"{SUPABASE_URL}/rest/v1/carbon_offsets",
            headers=headers,
            json=offset.model_dump()
        )
    
    return offset


@router.get(
    "/leaderboard",
    summary="Get $SAGE token leaderboard"
)
async def get_leaderboard(limit: int = 10):
    """Get top token holders."""
    headers = await get_supabase_headers()
    
    async with httpx.AsyncClient(timeout=10.0) as client:
        response = await client.get(
            f"{SUPABASE_URL}/rest/v1/token_balances",
            headers=headers,
            params={
                "order": "total_earned.desc",
                "limit": limit
            }
        )
        
        if response.status_code == 200:
            users = response.json()
            return {
                "leaderboard": [
                    {
                        "rank": i + 1,
                        "user_id": u["user_id"][:8] + "...",
                        "total_earned": u.get("total_earned", 0),
                        "balance": u.get("balance", 0),
                        "staked": u.get("staked", 0)
                    }
                    for i, u in enumerate(users)
                ]
            }
    
    return {"leaderboard": []}


@router.get("/economics", summary="Get token economics info")
async def get_economics():
    """Get $SAGE token economics."""
    return {
        "token_name": "$SAGE",
        "network": "Solana Devnet",
        "total_supply": "1,000,000,000",
        "earn_rates": {
            "scan_receipt": 5,
            "daily_goal_met": 10,
            "weekly_streak": 50,
            "meatless_day": 15,
            "complete_challenge": 25,
            "refer_friend": 50,
            "first_scan": 100
        },
        "spend_costs": {
            "mint_nft_bronze": 100,
            "mint_nft_silver": 250,
            "mint_nft_gold": 500,
            "mint_nft_platinum": 1000,
            "mint_nft_diamond": 2500,
            "carbon_offset_per_kg": 50
        },
        "staking_apy": "15%",
        "use_cases": [
            "Mint exclusive eco-NFTs",
            "Buy verified carbon offsets",
            "Stake for passive rewards",
            "Governance voting (coming soon)"
        ]
    }


@router.get("/health")
async def health():
    return {
        "status": "healthy",
        "token": "$SAGE",
        "network": "solana_devnet",
        "features": ["earn", "spend", "stake", "offset", "leaderboard"]
    }
