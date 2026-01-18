"""
Achievements & Badges Router - Gamification System
Tracks user progress and awards badges for eco-achievements
"""

import os
from typing import List, Optional
from datetime import datetime
from enum import Enum

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
import httpx

from app.core.logging import get_logger

router = APIRouter()
logger = get_logger(__name__)

SUPABASE_URL = os.getenv("SUPABASE_URL")
SUPABASE_SERVICE_KEY = os.getenv("SUPABASE_SERVICE_ROLE_KEY")


class BadgeRarity(str, Enum):
    COMMON = "common"
    RARE = "rare"
    EPIC = "epic"
    LEGENDARY = "legendary"


class Badge(BaseModel):
    id: str
    name: str
    description: str
    icon: str
    rarity: BadgeRarity
    requirement: str
    progress_required: int
    eco_points: int
    unlocked: bool = False
    unlocked_at: Optional[str] = None
    current_progress: int = 0


class UserAchievements(BaseModel):
    user_id: str
    total_badges: int
    unlocked_badges: int
    total_eco_points: int
    current_streak: int
    longest_streak: int
    badges: List[Badge]
    recent_unlocks: List[Badge]
    next_badge: Optional[Badge] = None


# Badge Definitions
BADGES_DB = [
    # Beginner Badges (Common)
    {
        "id": "first-scan",
        "name": "First Steps",
        "description": "Scan your first receipt",
        "icon": "👋",
        "rarity": "common",
        "requirement": "scans",
        "progress_required": 1,
        "eco_points": 10
    },
    {
        "id": "scanner-5",
        "name": "Getting Started",
        "description": "Scan 5 receipts",
        "icon": "📸",
        "rarity": "common",
        "requirement": "scans",
        "progress_required": 5,
        "eco_points": 25
    },
    {
        "id": "first-save",
        "name": "Carbon Conscious",
        "description": "Save 1kg of CO₂ vs baseline",
        "icon": "🌱",
        "rarity": "common",
        "requirement": "co2_saved",
        "progress_required": 1,
        "eco_points": 15
    },
    {
        "id": "streak-3",
        "name": "Habit Forming",
        "description": "Maintain a 3-day scanning streak",
        "icon": "🔥",
        "rarity": "common",
        "requirement": "streak",
        "progress_required": 3,
        "eco_points": 20
    },
    
    # Intermediate Badges (Rare)
    {
        "id": "scanner-25",
        "name": "Receipt Collector",
        "description": "Scan 25 receipts",
        "icon": "📋",
        "rarity": "rare",
        "requirement": "scans",
        "progress_required": 25,
        "eco_points": 50
    },
    {
        "id": "co2-saver-10",
        "name": "Eco Warrior",
        "description": "Save 10kg of CO₂",
        "icon": "💪",
        "rarity": "rare",
        "requirement": "co2_saved",
        "progress_required": 10,
        "eco_points": 75
    },
    {
        "id": "streak-7",
        "name": "Weekly Champion",
        "description": "Maintain a 7-day streak",
        "icon": "⭐",
        "rarity": "rare",
        "requirement": "streak",
        "progress_required": 7,
        "eco_points": 50
    },
    {
        "id": "meatless-week",
        "name": "Meatless Maverick",
        "description": "Go 7 days without buying meat",
        "icon": "🥗",
        "rarity": "rare",
        "requirement": "meatless_days",
        "progress_required": 7,
        "eco_points": 100
    },
    {
        "id": "challenge-3",
        "name": "Challenge Accepted",
        "description": "Complete 3 eco challenges",
        "icon": "🎯",
        "rarity": "rare",
        "requirement": "challenges",
        "progress_required": 3,
        "eco_points": 60
    },
    
    # Advanced Badges (Epic)
    {
        "id": "scanner-100",
        "name": "Scanning Legend",
        "description": "Scan 100 receipts",
        "icon": "🏆",
        "rarity": "epic",
        "requirement": "scans",
        "progress_required": 100,
        "eco_points": 200
    },
    {
        "id": "co2-saver-50",
        "name": "Climate Champion",
        "description": "Save 50kg of CO₂",
        "icon": "🌍",
        "rarity": "epic",
        "requirement": "co2_saved",
        "progress_required": 50,
        "eco_points": 250
    },
    {
        "id": "streak-30",
        "name": "Monthly Master",
        "description": "Maintain a 30-day streak",
        "icon": "🌟",
        "rarity": "epic",
        "requirement": "streak",
        "progress_required": 30,
        "eco_points": 150
    },
    {
        "id": "plant-based-month",
        "name": "Plant Pioneer",
        "description": "Buy only plant-based for 30 days",
        "icon": "🌿",
        "rarity": "epic",
        "requirement": "plant_based_days",
        "progress_required": 30,
        "eco_points": 300
    },
    
    # Master Badges (Legendary)
    {
        "id": "scanner-500",
        "name": "Receipt Royalty",
        "description": "Scan 500 receipts",
        "icon": "👑",
        "rarity": "legendary",
        "requirement": "scans",
        "progress_required": 500,
        "eco_points": 500
    },
    {
        "id": "co2-saver-100",
        "name": "Planet Protector",
        "description": "Save 100kg of CO₂",
        "icon": "🛡️",
        "rarity": "legendary",
        "requirement": "co2_saved",
        "progress_required": 100,
        "eco_points": 500
    },
    {
        "id": "top-10",
        "name": "Elite Eco",
        "description": "Reach top 10 on leaderboard",
        "icon": "💎",
        "rarity": "legendary",
        "requirement": "leaderboard_rank",
        "progress_required": 10,
        "eco_points": 1000
    },
]

# In-memory user progress (Supabase in production)
user_stats = {}


async def get_supabase_headers():
    if not SUPABASE_SERVICE_KEY:
        return None
    return {
        "apikey": SUPABASE_SERVICE_KEY,
        "Authorization": f"Bearer {SUPABASE_SERVICE_KEY}",
        "Content-Type": "application/json"
    }


async def get_user_stats(user_id: str) -> dict:
    """Get user's achievement stats from receipts data."""
    headers = await get_supabase_headers()
    
    stats = {
        "scans": 0,
        "co2_saved": 0,
        "streak": 0,
        "meatless_days": 0,
        "plant_based_days": 0,
        "challenges": 0,
        "leaderboard_rank": 100
    }
    
    if headers:
        try:
            async with httpx.AsyncClient(timeout=30.0) as client:
                response = await client.get(
                    f"{SUPABASE_URL}/rest/v1/receipts",
                    headers=headers,
                    params={"user_id": f"eq.{user_id}", "limit": 500}
                )
                if response.status_code == 200:
                    receipts = response.json()
                    stats["scans"] = len(receipts)
                    
                    # Calculate CO2 saved (baseline 10kg per receipt)
                    total_co2 = sum(r.get("total_co2", 0) or 0 for r in receipts)
                    baseline = 10.0 * len(receipts)
                    stats["co2_saved"] = max(0, baseline - total_co2)
                    
                    # Calculate streak (simplified)
                    if receipts:
                        from datetime import datetime, timedelta
                        dates = sorted(set(
                            datetime.fromisoformat(r["created_at"].replace("Z", "+00:00")).date()
                            for r in receipts if r.get("created_at")
                        ), reverse=True)
                        streak = 1
                        for i in range(len(dates) - 1):
                            if (dates[i] - dates[i + 1]).days == 1:
                                streak += 1
                            else:
                                break
                        stats["streak"] = streak
        except Exception as e:
            logger.warning(f"Could not fetch user stats: {e}")
    
    return stats


@router.get(
    "/{user_id}",
    response_model=UserAchievements,
    summary="Get user's achievements and badges"
)
async def get_achievements(user_id: str):
    """
    Get all badges with progress for a user.
    Calculates which badges are unlocked based on user activity.
    """
    logger.info(f"Fetching achievements for user: {user_id}")
    
    # Get user's stats
    stats = await get_user_stats(user_id)
    
    badges = []
    unlocked_count = 0
    total_eco_points = 0
    recent_unlocks = []
    next_badge = None
    min_progress_to_next = float('inf')
    
    for badge_def in BADGES_DB:
        requirement = badge_def["requirement"]
        progress_required = badge_def["progress_required"]
        current_progress = 0
        
        # Calculate progress based on requirement type
        if requirement == "scans":
            current_progress = stats["scans"]
        elif requirement == "co2_saved":
            current_progress = int(stats["co2_saved"])
        elif requirement == "streak":
            current_progress = stats["streak"]
        elif requirement == "meatless_days":
            current_progress = stats.get("meatless_days", 0)
        elif requirement == "plant_based_days":
            current_progress = stats.get("plant_based_days", 0)
        elif requirement == "challenges":
            current_progress = stats.get("challenges", 0)
        elif requirement == "leaderboard_rank":
            # For rank, lower is better
            if stats.get("leaderboard_rank", 100) <= progress_required:
                current_progress = progress_required
        
        unlocked = current_progress >= progress_required
        
        badge = Badge(
            id=badge_def["id"],
            name=badge_def["name"],
            description=badge_def["description"],
            icon=badge_def["icon"],
            rarity=BadgeRarity(badge_def["rarity"]),
            requirement=requirement,
            progress_required=progress_required,
            eco_points=badge_def["eco_points"],
            unlocked=unlocked,
            current_progress=min(current_progress, progress_required),
            unlocked_at=datetime.utcnow().isoformat() if unlocked else None
        )
        badges.append(badge)
        
        if unlocked:
            unlocked_count += 1
            total_eco_points += badge_def["eco_points"]
        else:
            # Track closest badge to unlock
            progress_ratio = current_progress / progress_required if progress_required > 0 else 0
            remaining = 1 - progress_ratio
            if remaining < min_progress_to_next:
                min_progress_to_next = remaining
                next_badge = badge
    
    # Get recently unlocked (last 3)
    recent_unlocks = [b for b in badges if b.unlocked][:3]
    
    return UserAchievements(
        user_id=user_id,
        total_badges=len(BADGES_DB),
        unlocked_badges=unlocked_count,
        total_eco_points=total_eco_points,
        current_streak=stats["streak"],
        longest_streak=stats["streak"],  # Would track separately in production
        badges=badges,
        recent_unlocks=recent_unlocks,
        next_badge=next_badge
    )


@router.post(
    "/{user_id}/check-unlock",
    summary="Check and unlock new badges"
)
async def check_and_unlock(user_id: str):
    """
    Check if user has earned any new badges.
    Returns newly unlocked badges.
    """
    achievements = await get_achievements(user_id)
    newly_unlocked = [b for b in achievements.badges if b.unlocked]
    
    return {
        "checked": True,
        "total_unlocked": achievements.unlocked_badges,
        "new_badges": [b.model_dump() for b in newly_unlocked[:5]],
        "eco_points": achievements.total_eco_points
    }


@router.get("/health")
async def health_check():
    return {
        "status": "healthy",
        "total_badges": len(BADGES_DB),
        "supabase_configured": bool(SUPABASE_URL and SUPABASE_SERVICE_KEY)
    }
