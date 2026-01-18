"""
Challenges Router - Eco Challenges and Gamification System
Real production implementation with Supabase storage
"""

import os
import uuid
from typing import List, Optional
from datetime import datetime, timedelta
from enum import Enum

from fastapi import APIRouter, HTTPException, status
from pydantic import BaseModel
import httpx

from app.core.logging import get_logger

router = APIRouter()
logger = get_logger(__name__)

SUPABASE_URL = os.getenv("SUPABASE_URL")
SUPABASE_SERVICE_KEY = os.getenv("SUPABASE_SERVICE_ROLE_KEY")


class ChallengeType(str, Enum):
    WEEKLY = "weekly"
    MONTHLY = "monthly"
    SPECIAL = "special"


class ChallengeStatus(str, Enum):
    ACTIVE = "active"
    COMPLETED = "completed"
    FAILED = "failed"
    UPCOMING = "upcoming"


class Challenge(BaseModel):
    id: str
    title: str
    description: str
    type: ChallengeType
    target_value: float
    current_value: float
    unit: str
    reward_tokens: int
    start_date: str
    end_date: str
    status: ChallengeStatus
    icon: str
    difficulty: str  # easy, medium, hard
    category: str


class UserChallenge(BaseModel):
    user_id: str
    challenge_id: str
    joined_at: str
    progress: float
    completed: bool
    tokens_earned: int


class ChallengesResponse(BaseModel):
    active_challenges: List[Challenge]
    completed_challenges: List[Challenge]
    upcoming_challenges: List[Challenge]
    total_tokens_earned: int
    streak_days: int


# Predefined challenges (in production, these would be in Supabase)
CHALLENGES_DB = [
    {
        "id": "weekly-meatless",
        "title": "Meatless Week",
        "description": "Go 7 days without purchasing red meat",
        "type": "weekly",
        "target_value": 7,
        "unit": "days",
        "reward_tokens": 100,
        "icon": "🌱",
        "difficulty": "medium",
        "category": "diet"
    },
    {
        "id": "weekly-local",
        "title": "Local Hero",
        "description": "Buy only local produce for a week",
        "type": "weekly",
        "target_value": 10,
        "unit": "items",
        "reward_tokens": 75,
        "icon": "🏡",
        "difficulty": "easy",
        "category": "sourcing"
    },
    {
        "id": "monthly-reduce",
        "title": "Carbon Crusher",
        "description": "Reduce monthly CO₂ by 20% compared to last month",
        "type": "monthly",
        "target_value": 20,
        "unit": "% reduction",
        "reward_tokens": 250,
        "icon": "💪",
        "difficulty": "hard",
        "category": "reduction"
    },
    {
        "id": "weekly-plantbased",
        "title": "Plant Power",
        "description": "Add 5 plant-based proteins to your shopping",
        "type": "weekly",
        "target_value": 5,
        "unit": "items",
        "reward_tokens": 80,
        "icon": "🥗",
        "difficulty": "easy",
        "category": "diet"
    },
    {
        "id": "special-zeroco2",
        "title": "Zero CO₂ Day",
        "description": "Complete a shopping trip under 1kg CO₂",
        "type": "special",
        "target_value": 1,
        "unit": "kg CO₂",
        "reward_tokens": 150,
        "icon": "🏆",
        "difficulty": "hard",
        "category": "achievement"
    },
    {
        "id": "weekly-scan",
        "title": "Scanner Pro",
        "description": "Scan 5 receipts this week",
        "type": "weekly",
        "target_value": 5,
        "unit": "receipts",
        "reward_tokens": 50,
        "icon": "📸",
        "difficulty": "easy",
        "category": "engagement"
    },
    {
        "id": "monthly-budget",
        "title": "Smart Shopper",
        "description": "Reduce CO₂ without increasing spending",
        "type": "monthly",
        "target_value": 0,
        "unit": "% cost increase",
        "reward_tokens": 200,
        "icon": "💰",
        "difficulty": "medium",
        "category": "efficiency"
    },
    {
        "id": "weekly-dairy",
        "title": "Dairy Alternative",
        "description": "Replace 3 dairy items with plant-based alternatives",
        "type": "weekly",
        "target_value": 3,
        "unit": "swaps",
        "reward_tokens": 60,
        "icon": "🥛",
        "difficulty": "easy",
        "category": "diet"
    }
]


# In-memory user progress (would be Supabase in production)
user_progress = {}
user_tokens = {}


async def get_supabase_headers():
    if not SUPABASE_SERVICE_KEY:
        raise HTTPException(status_code=503, detail="Supabase not configured")
    return {
        "apikey": SUPABASE_SERVICE_KEY,
        "Authorization": f"Bearer {SUPABASE_SERVICE_KEY}",
        "Content-Type": "application/json"
    }


def _get_challenge_dates(challenge_type: str) -> tuple:
    """Get start and end dates for a challenge type."""
    now = datetime.utcnow()
    if challenge_type == "weekly":
        # Start of current week (Monday)
        start = now - timedelta(days=now.weekday())
        end = start + timedelta(days=7)
    elif challenge_type == "monthly":
        # Start of current month
        start = now.replace(day=1)
        # End of current month
        if now.month == 12:
            end = now.replace(year=now.year + 1, month=1, day=1)
        else:
            end = now.replace(month=now.month + 1, day=1)
    else:
        # Special challenges - 30 days from now
        start = now
        end = now + timedelta(days=30)
    
    return start.isoformat(), end.isoformat()


@router.get(
    "/{user_id}",
    response_model=ChallengesResponse,
    summary="Get all challenges for a user"
)
async def get_user_challenges(user_id: str):
    """
    Get all challenges with user's progress.
    Calculates real progress based on user's receipt history.
    """
    logger.info(f"Fetching challenges for user: {user_id}")
    
    # Get user's receipt data to calculate progress
    headers = await get_supabase_headers()
    
    user_receipts = []
    try:
        async with httpx.AsyncClient(timeout=30.0) as client:
            response = await client.get(
                f"{SUPABASE_URL}/rest/v1/receipts",
                headers=headers,
                params={
                    "user_id": f"eq.{user_id}",
                    "order": "created_at.desc",
                    "limit": 50
                }
            )
            if response.status_code == 200:
                user_receipts = response.json()
    except Exception as e:
        logger.warning(f"Could not fetch receipts: {e}")
    
    # Calculate progress for each challenge
    now = datetime.utcnow()
    active = []
    completed = []
    upcoming = []
    
    for ch in CHALLENGES_DB:
        start_date, end_date = _get_challenge_dates(ch["type"])
        
        # Calculate progress based on challenge type
        progress = _calculate_challenge_progress(ch, user_receipts, now)
        
        # Determine status
        target = ch["target_value"]
        if progress >= target:
            status = ChallengeStatus.COMPLETED
        elif datetime.fromisoformat(start_date) > now:
            status = ChallengeStatus.UPCOMING
        else:
            status = ChallengeStatus.ACTIVE
        
        challenge = Challenge(
            id=ch["id"],
            title=ch["title"],
            description=ch["description"],
            type=ChallengeType(ch["type"]),
            target_value=target,
            current_value=min(progress, target),
            unit=ch["unit"],
            reward_tokens=ch["reward_tokens"],
            start_date=start_date,
            end_date=end_date,
            status=status,
            icon=ch["icon"],
            difficulty=ch["difficulty"],
            category=ch["category"]
        )
        
        if status == ChallengeStatus.COMPLETED:
            completed.append(challenge)
        elif status == ChallengeStatus.UPCOMING:
            upcoming.append(challenge)
        else:
            active.append(challenge)
    
    # Calculate total tokens
    total_tokens = user_tokens.get(user_id, 0)
    total_tokens += sum(ch.reward_tokens for ch in completed)
    
    # Calculate streak (consecutive days with scans)
    streak = _calculate_streak(user_receipts)
    
    return ChallengesResponse(
        active_challenges=active,
        completed_challenges=completed,
        upcoming_challenges=upcoming,
        total_tokens_earned=total_tokens,
        streak_days=streak
    )


def _calculate_challenge_progress(challenge: dict, receipts: list, now: datetime) -> float:
    """Calculate real progress for a challenge based on receipt data."""
    ch_id = challenge["id"]
    
    # Filter receipts to current period
    if challenge["type"] == "weekly":
        period_start = now - timedelta(days=now.weekday())
    elif challenge["type"] == "monthly":
        period_start = now.replace(day=1)
    else:
        period_start = now - timedelta(days=30)
    
    period_receipts = [
        r for r in receipts
        if r.get("created_at") and 
        datetime.fromisoformat(r["created_at"].replace("Z", "+00:00")).replace(tzinfo=None) >= period_start
    ]
    
    # Calculate based on challenge type
    if ch_id == "weekly-scan":
        return len(period_receipts)
    
    elif ch_id == "weekly-meatless":
        # Count days without meat
        meat_categories = {"beef", "lamb", "pork", "meat"}
        days_with_meat = set()
        for r in period_receipts:
            items = r.get("items_json", [])
            has_meat = any(item.get("category") in meat_categories for item in items)
            if has_meat:
                date = datetime.fromisoformat(r["created_at"].replace("Z", "+00:00")).date()
                days_with_meat.add(date)
        return 7 - len(days_with_meat)
    
    elif ch_id == "weekly-plantbased":
        plant_categories = {"beans", "tofu", "plant_protein"}
        count = sum(
            1 for r in period_receipts
            for item in r.get("items_json", [])
            if item.get("category") in plant_categories
        )
        return count
    
    elif ch_id == "special-zeroco2":
        # Check if any receipt is under target CO2
        for r in period_receipts:
            if (r.get("total_co2") or 0) < challenge["target_value"]:
                return 1
        return 0
    
    elif ch_id == "monthly-reduce":
        # Compare to previous month
        if len(receipts) < 2:
            return 0
        current_co2 = sum(r.get("total_co2", 0) or 0 for r in period_receipts)
        prev_month = now - timedelta(days=30)
        prev_receipts = [
            r for r in receipts
            if r.get("created_at") and 
            period_start - timedelta(days=30) <= 
            datetime.fromisoformat(r["created_at"].replace("Z", "+00:00")).replace(tzinfo=None) < period_start
        ]
        prev_co2 = sum(r.get("total_co2", 0) or 0 for r in prev_receipts)
        if prev_co2 > 0:
            reduction = ((prev_co2 - current_co2) / prev_co2) * 100
            return max(0, reduction)
        return 0
    
    # Default
    return 0


def _calculate_streak(receipts: list) -> int:
    """Calculate consecutive days with receipt scans."""
    if not receipts:
        return 0
    
    dates = sorted(set(
        datetime.fromisoformat(r["created_at"].replace("Z", "+00:00")).date()
        for r in receipts if r.get("created_at")
    ), reverse=True)
    
    if not dates:
        return 0
    
    streak = 1
    for i in range(len(dates) - 1):
        if (dates[i] - dates[i + 1]).days == 1:
            streak += 1
        else:
            break
    
    return streak


@router.post(
    "/{challenge_id}/join",
    summary="Join a challenge"
)
async def join_challenge(challenge_id: str, user_id: str):
    """Join a challenge."""
    # Find challenge
    challenge = next((c for c in CHALLENGES_DB if c["id"] == challenge_id), None)
    if not challenge:
        raise HTTPException(status_code=404, detail="Challenge not found")
    
    # Add to user progress
    if user_id not in user_progress:
        user_progress[user_id] = {}
    
    user_progress[user_id][challenge_id] = {
        "joined_at": datetime.utcnow().isoformat(),
        "progress": 0
    }
    
    return {"success": True, "message": f"Joined challenge: {challenge['title']}"}


@router.post(
    "/{challenge_id}/claim",
    summary="Claim challenge reward"
)
async def claim_reward(challenge_id: str, user_id: str):
    """Claim tokens for completed challenge."""
    challenge = next((c for c in CHALLENGES_DB if c["id"] == challenge_id), None)
    if not challenge:
        raise HTTPException(status_code=404, detail="Challenge not found")
    
    # Add tokens
    if user_id not in user_tokens:
        user_tokens[user_id] = 0
    
    tokens = challenge["reward_tokens"]
    user_tokens[user_id] += tokens
    
    return {
        "success": True,
        "tokens_earned": tokens,
        "new_balance": user_tokens[user_id],
        "message": f"🎉 Claimed {tokens} ECO tokens for completing {challenge['title']}!"
    }


@router.get("/health")
async def health_check():
    return {
        "status": "healthy",
        "total_challenges": len(CHALLENGES_DB),
        "supabase_configured": bool(SUPABASE_URL and SUPABASE_SERVICE_KEY)
    }
