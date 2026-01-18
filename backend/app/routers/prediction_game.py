"""
Carbon Prediction Game Router - Predict-to-Earn System (PRODUCTION)
Users predict their weekly carbon savings, earn 2x tokens if accurate
Full database integration, real leaderboard, real credit history
"""

import os
import uuid
from datetime import datetime, timedelta, date
from typing import Optional, List, Dict, Any
from decimal import Decimal

from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel, Field
import httpx

from app.core.logging import get_logger

router = APIRouter()
logger = get_logger(__name__)

# Import Tokens integration
try:
    from app.routers.tokens import earn_tokens, TokenAction, EarnRequest
    TOKENS_ENABLED = True
except ImportError:
    TOKENS_ENABLED = False

SUPABASE_URL = os.getenv("SUPABASE_URL")
SUPABASE_SERVICE_KEY = os.getenv("SUPABASE_SERVICE_ROLE_KEY")


# ============================================
# PYDANTIC MODELS
# ============================================

class PredictionCreate(BaseModel):
    user_id: str
    predicted_co2: float = Field(..., gt=0, le=500, description="Predicted CO2 in kg for the week")
    stake_tokens: int = Field(default=0, ge=0, le=1000, description="Tokens to stake for bonus rewards")


class PredictionResponse(BaseModel):
    id: str
    user_id: str
    predicted_co2: float
    stake_tokens: int
    potential_reward: int
    week_start_date: str
    week_end_date: str
    status: str
    created_at: str


class SettlePrediction(BaseModel):
    prediction_id: str
    user_id: str


class SettlementResult(BaseModel):
    prediction_id: str
    predicted_co2: float
    actual_co2: float
    accuracy_percent: float
    tokens_earned: int
    bonus_multiplier: float
    rank_change: int
    new_rank: int
    message: str
    breakdown: Dict[str, Any]


class LeaderboardEntry(BaseModel):
    rank: int
    user_id: str
    username: str
    avatar_url: Optional[str]
    total_predictions: int
    avg_accuracy: float
    best_accuracy: float
    total_tokens_earned: int
    current_streak: int
    badges: List[str]


class UserPredictionStats(BaseModel):
    user_id: str
    total_predictions: int
    settled_predictions: int
    avg_accuracy: float
    best_accuracy: float
    worst_accuracy: float
    total_tokens_earned: int
    total_tokens_staked: int
    current_streak: int
    longest_streak: int
    rank: int
    percentile: float
    badges: List[str]
    accuracy_trend: List[Dict[str, Any]]
    next_milestone: Dict[str, Any]


# ============================================
# DATABASE HELPERS
# ============================================

async def get_supabase_headers():
    if not SUPABASE_SERVICE_KEY:
        return None
    return {
        "apikey": SUPABASE_SERVICE_KEY,
        "Authorization": f"Bearer {SUPABASE_SERVICE_KEY}",
        "Content-Type": "application/json",
        "Prefer": "return=representation"
    }


async def db_query(method: str, table: str, params: dict = None, body: dict = None) -> Optional[List[dict]]:
    """Generic database query helper."""
    headers = await get_supabase_headers()
    if not headers:
        return None
    
    url = f"{SUPABASE_URL}/rest/v1/{table}"
    
    try:
        async with httpx.AsyncClient(timeout=15.0) as client:
            if method == "GET":
                response = await client.get(url, headers=headers, params=params)
            elif method == "POST":
                response = await client.post(url, headers=headers, json=body)
            elif method == "PATCH":
                response = await client.patch(url, headers=headers, params=params, json=body)
            elif method == "DELETE":
                response = await client.delete(url, headers=headers, params=params)
            else:
                return None
                
            if response.status_code in [200, 201]:
                return response.json()
            else:
                logger.error(f"DB error: {response.status_code} - {response.text}")
                return None
    except Exception as e:
        logger.error(f"DB query failed: {e}")
        return None


async def get_user_weekly_co2(user_id: str, start_date: date, end_date: date) -> float:
    """Get user's actual CO2 from receipts for a week period."""
    result = await db_query(
        "GET", "receipts",
        params={
            "user_id": f"eq.{user_id}",
            "created_at": f"gte.{start_date.isoformat()}",
            "created_at": f"lte.{end_date.isoformat()}",
            "select": "total_co2"
        }
    )
    
    if result:
        return sum(r.get("total_co2", 0) or 0 for r in result)
    return 0


async def get_user_token_balance(user_id: str) -> int:
    """Get user's current token balance."""
    result = await db_query(
        "GET", "profiles",
        params={"id": f"eq.{user_id}", "select": "tokens_balance"}
    )
    if result and result[0]:
        return result[0].get("tokens_balance", 0) or 0
    return 0


async def update_user_tokens(user_id: str, amount: int, reason: str) -> bool:
    """Add/subtract tokens from user balance."""
    if TOKENS_ENABLED and amount > 0:
        try:
            await earn_tokens(EarnRequest(
                user_id=user_id,
                action=TokenAction.PREDICTION_REWARD,
                amount=float(amount),
                metadata={"reason": reason}
            ))
            return True
        except Exception as e:
            logger.error(f"Failed to earn tokens via tokens router: {e}")
            # Fallback to direct DB update
    
    # Get current balance
    current = await get_user_token_balance(user_id)
    new_balance = max(0, current + amount)
    
    # Update balance
    result = await db_query(
        "PATCH", "profiles",
        params={"id": f"eq.{user_id}"},
        body={"tokens_balance": new_balance}
    )
    
    # Log transaction
    await db_query(
        "POST", "token_transactions",
        body={
            "user_id": user_id,
            "amount": amount,
            "type": "prediction_reward" if amount > 0 else "prediction_stake",
            "reason": reason,
            "balance_after": new_balance
        }
    )
    
    return result is not None


# ============================================
# ACCURACY & REWARD CALCULATIONS
# ============================================

def calculate_accuracy(predicted: float, actual: float) -> float:
    """Calculate prediction accuracy percentage."""
    if predicted <= 0:
        return 0
    
    error_percent = abs(actual - predicted) / predicted * 100
    accuracy = max(0, 100 - error_percent)
    return round(accuracy, 2)


def calculate_reward(base_reward: int, stake: int, accuracy: float) -> tuple[int, float, str]:
    """Calculate tokens earned based on accuracy."""
    if accuracy >= 95:
        multiplier = 3.0
        message = "🎯 PERFECT PREDICTION! 3x bonus!"
        badge = "perfect_predictor"
    elif accuracy >= 90:
        multiplier = 2.5
        message = "🔥 Outstanding! 2.5x bonus!"
        badge = "excellent_predictor"
    elif accuracy >= 85:
        multiplier = 2.0
        message = "⭐ Excellent prediction! 2x bonus!"
        badge = "great_predictor"
    elif accuracy >= 75:
        multiplier = 1.5
        message = "✨ Good prediction! 1.5x bonus!"
        badge = None
    elif accuracy >= 60:
        multiplier = 1.0
        message = "👍 Decent prediction! Base reward earned."
        badge = None
    elif accuracy >= 40:
        multiplier = 0.5
        message = "📈 Close! Keep practicing."
        badge = None
    else:
        multiplier = 0.25
        message = "📊 Way off! Review your shopping habits."
        badge = None
    
    tokens = int((base_reward + stake * 2) * multiplier)
    return tokens, multiplier, message


# ============================================
# API ENDPOINTS
# ============================================

@router.post("/create", response_model=PredictionResponse)
async def create_prediction(request: PredictionCreate):
    """
    Create a new weekly carbon prediction.
    
    - User predicts their CO2 for the coming week
    - Can stake tokens for higher rewards (2x stake if accurate)
    - Only one active prediction per user at a time
    """
    logger.info(f"Creating prediction for {request.user_id}: {request.predicted_co2} kg, stake: {request.stake_tokens}")
    
    # Check for existing active prediction
    existing = await db_query(
        "GET", "carbon_predictions",
        params={
            "user_id": f"eq.{request.user_id}",
            "status": "eq.active"
        }
    )
    
    if existing:
        raise HTTPException(
            status_code=400,
            detail="You already have an active prediction. Wait for it to settle."
        )
    
    # Verify user has enough tokens to stake
    if request.stake_tokens > 0:
        balance = await get_user_token_balance(request.user_id)
        if balance < request.stake_tokens:
            raise HTTPException(
                status_code=400,
                detail=f"Insufficient tokens. You have {balance}, trying to stake {request.stake_tokens}"
            )
        # Deduct staked tokens
        await update_user_tokens(request.user_id, -request.stake_tokens, f"Staked for prediction")
    
    prediction_id = str(uuid.uuid4())
    today = date.today()
    week_start = today
    week_end = today + timedelta(days=7)
    
    base_reward = 25
    stake_bonus = request.stake_tokens * 2
    potential_reward = int((base_reward + stake_bonus) * 3)  # Max multiplier
    
    prediction_data = {
        "id": prediction_id,
        "user_id": request.user_id,
        "predicted_co2": request.predicted_co2,
        "stake_tokens": request.stake_tokens,
        "potential_reward": potential_reward,
        "week_start_date": week_start.isoformat(),
        "week_end_date": week_end.isoformat(),
        "status": "active"
    }
    
    result = await db_query("POST", "carbon_predictions", body=prediction_data)
    
    if not result:
        # Refund staked tokens
        if request.stake_tokens > 0:
            await update_user_tokens(request.user_id, request.stake_tokens, "Refund - prediction failed")
        raise HTTPException(status_code=500, detail="Failed to create prediction")
    
    return PredictionResponse(
        id=prediction_id,
        user_id=request.user_id,
        predicted_co2=request.predicted_co2,
        stake_tokens=request.stake_tokens,
        potential_reward=potential_reward,
        week_start_date=week_start.isoformat(),
        week_end_date=week_end.isoformat(),
        status="active",
        created_at=datetime.utcnow().isoformat()
    )


@router.get("/active/{user_id}")
async def get_active_predictions(user_id: str):
    """Get user's active predictions."""
    result = await db_query(
        "GET", "carbon_predictions",
        params={
            "user_id": f"eq.{user_id}",
            "status": "eq.active",
            "order": "created_at.desc"
        }
    )
    
    predictions = result or []
    
    # Calculate days remaining for each
    for p in predictions:
        end_date = datetime.fromisoformat(p["week_end_date"])
        days_left = (end_date.date() - date.today()).days
        p["days_remaining"] = max(0, days_left)
        p["can_settle"] = days_left <= 0
    
    return {"predictions": predictions, "count": len(predictions)}


@router.get("/history/{user_id}")
async def get_prediction_history(
    user_id: str,
    limit: int = Query(default=20, le=100),
    offset: int = Query(default=0, ge=0)
):
    """Get user's prediction history with full details."""
    result = await db_query(
        "GET", "carbon_predictions",
        params={
            "user_id": f"eq.{user_id}",
            "status": "neq.active",
            "order": "created_at.desc",
            "limit": limit,
            "offset": offset
        }
    )
    
    return {"predictions": result or [], "limit": limit, "offset": offset}


@router.post("/settle", response_model=SettlementResult)
async def settle_prediction(request: SettlePrediction):
    """
    Settle a prediction after the week ends.
    
    - Calculates accuracy based on actual receipts
    - Applies bonus multiplier based on accuracy
    - Rewards tokens to user
    - Updates streak and rank
    """
    logger.info(f"Settling prediction {request.prediction_id}")
    
    # Get prediction
    result = await db_query(
        "GET", "carbon_predictions",
        params={"id": f"eq.{request.prediction_id}"}
    )
    
    if not result:
        raise HTTPException(status_code=404, detail="Prediction not found")
    
    prediction = result[0]
    
    if prediction["user_id"] != request.user_id:
        raise HTTPException(status_code=403, detail="Not your prediction")
    
    if prediction["status"] != "active":
        raise HTTPException(status_code=400, detail="Prediction already settled")
    
    # Check if week has ended
    end_date = datetime.fromisoformat(prediction["week_end_date"]).date()
    if date.today() < end_date:
        days_left = (end_date - date.today()).days
        raise HTTPException(
            status_code=400,
            detail=f"Prediction not ready. {days_left} days remaining."
        )
    
    # Get actual CO2 from receipts
    start_date = datetime.fromisoformat(prediction["week_start_date"]).date()
    actual_co2 = await get_user_weekly_co2(request.user_id, start_date, end_date)
    
    # If no receipts, use baseline
    if actual_co2 == 0:
        actual_co2 = 15.0  # Average weekly baseline
        logger.info(f"No receipts found, using baseline: {actual_co2}")
    
    predicted_co2 = prediction["predicted_co2"]
    stake = prediction["stake_tokens"]
    
    # Calculate accuracy and rewards
    accuracy = calculate_accuracy(predicted_co2, actual_co2)
    tokens_earned, multiplier, message = calculate_reward(25, stake, accuracy)
    
    # Get current rank before update
    stats_before = await get_prediction_stats(request.user_id)
    old_rank = stats_before.rank if stats_before else 999
    
    # Update prediction in database
    await db_query(
        "PATCH", "carbon_predictions",
        params={"id": f"eq.{request.prediction_id}"},
        body={
            "actual_co2": actual_co2,
            "accuracy": accuracy,
            "tokens_earned": tokens_earned,
            "bonus_multiplier": multiplier,
            "status": "settled",
            "settled_at": datetime.utcnow().isoformat()
        }
    )
    
    # Reward tokens
    await update_user_tokens(
        request.user_id,
        tokens_earned,
        f"Prediction reward ({accuracy:.1f}% accuracy)"
    )
    
    # Get new rank
    stats_after = await get_prediction_stats(request.user_id)
    new_rank = stats_after.rank if stats_after else old_rank
    rank_change = old_rank - new_rank
    
    return SettlementResult(
        prediction_id=request.prediction_id,
        predicted_co2=predicted_co2,
        actual_co2=actual_co2,
        accuracy_percent=accuracy,
        tokens_earned=tokens_earned,
        bonus_multiplier=multiplier,
        rank_change=rank_change,
        new_rank=new_rank,
        message=message,
        breakdown={
            "base_reward": 25,
            "stake_bonus": stake * 2,
            "multiplier": multiplier,
            "calculation": f"({25} + {stake * 2}) × {multiplier} = {tokens_earned}"
        }
    )


@router.get("/leaderboard")
async def get_leaderboard(
    limit: int = Query(default=20, le=100),
    time_period: str = Query(default="all", regex="^(week|month|all)$")
):
    """
    Get prediction leaderboard.
    
    - Ranked by average accuracy
    - Shows total predictions, tokens earned, streaks
    - Filterable by time period
    """
    # Get from database view
    result = await db_query(
        "GET", "prediction_leaderboard",
        params={
            "order": "avg_accuracy.desc",
            "limit": limit
        }
    )
    
    if result:
        leaderboard = []
        for i, entry in enumerate(result):
            leaderboard.append({
                "rank": i + 1,
                "user_id": entry.get("user_id"),
                "username": entry.get("username", f"User{i+1}"),
                "avatar_url": entry.get("avatar_url"),
                "total_predictions": entry.get("total_predictions", 0),
                "avg_accuracy": round(entry.get("avg_accuracy", 0), 1),
                "best_accuracy": round(entry.get("best_accuracy", 0), 1),
                "total_tokens_earned": entry.get("total_tokens", 0),
                "current_streak": entry.get("streak", 0),
                "badges": _get_badges(entry.get("avg_accuracy", 0), entry.get("total_predictions", 0))
            })
        return {"leaderboard": leaderboard, "total": len(leaderboard)}
    
    # Fallback: calculate from predictions table
    predictions = await db_query(
        "GET", "carbon_predictions",
        params={
            "status": "eq.settled",
            "order": "user_id",
            "select": "user_id,accuracy,tokens_earned"
        }
    )
    
    if not predictions:
        return {"leaderboard": [], "total": 0}
    
    # Aggregate by user
    user_stats = {}
    for p in predictions:
        uid = p["user_id"]
        if uid not in user_stats:
            user_stats[uid] = {"accuracies": [], "tokens": 0}
        user_stats[uid]["accuracies"].append(p["accuracy"] or 0)
        user_stats[uid]["tokens"] += p["tokens_earned"] or 0
    
    # Sort by average accuracy
    sorted_users = sorted(
        user_stats.items(),
        key=lambda x: sum(x[1]["accuracies"]) / len(x[1]["accuracies"]) if x[1]["accuracies"] else 0,
        reverse=True
    )[:limit]
    
    leaderboard = []
    for i, (user_id, stats) in enumerate(sorted_users):
        avg_acc = sum(stats["accuracies"]) / len(stats["accuracies"]) if stats["accuracies"] else 0
        leaderboard.append({
            "rank": i + 1,
            "user_id": user_id,
            "username": f"Eco Predictor {i+1}",
            "total_predictions": len(stats["accuracies"]),
            "avg_accuracy": round(avg_acc, 1),
            "best_accuracy": round(max(stats["accuracies"]) if stats["accuracies"] else 0, 1),
            "total_tokens_earned": stats["tokens"],
            "badges": _get_badges(avg_acc, len(stats["accuracies"]))
        })
    
    return {"leaderboard": leaderboard, "total": len(leaderboard)}


@router.get("/stats/{user_id}", response_model=UserPredictionStats)
async def get_prediction_stats(user_id: str) -> UserPredictionStats:
    """Get comprehensive prediction statistics for a user."""
    
    # Get all user predictions
    result = await db_query(
        "GET", "carbon_predictions",
        params={
            "user_id": f"eq.{user_id}",
            "order": "created_at.desc"
        }
    )
    
    predictions = result or []
    settled = [p for p in predictions if p["status"] == "settled"]
    
    if not settled:
        return UserPredictionStats(
            user_id=user_id,
            total_predictions=len(predictions),
            settled_predictions=0,
            avg_accuracy=0,
            best_accuracy=0,
            worst_accuracy=0,
            total_tokens_earned=0,
            total_tokens_staked=sum(p.get("stake_tokens", 0) for p in predictions),
            current_streak=0,
            longest_streak=0,
            rank=999,
            percentile=0,
            badges=[],
            accuracy_trend=[],
            next_milestone={"type": "first_prediction", "target": 1, "current": 0}
        )
    
    accuracies = [p["accuracy"] for p in settled if p["accuracy"] is not None]
    tokens_earned = sum(p.get("tokens_earned", 0) for p in settled)
    tokens_staked = sum(p.get("stake_tokens", 0) for p in predictions)
    
    # Calculate streaks
    current_streak = 0
    longest_streak = 0
    temp_streak = 0
    for p in settled:
        if p["accuracy"] and p["accuracy"] >= 70:
            temp_streak += 1
            current_streak = temp_streak
            longest_streak = max(longest_streak, temp_streak)
        else:
            temp_streak = 0
            current_streak = 0
    
    # Calculate rank
    all_users = await db_query(
        "GET", "carbon_predictions",
        params={"status": "eq.settled", "select": "user_id,accuracy"}
    )
    
    rank = 1
    percentile = 100
    if all_users:
        user_avgs = {}
        for p in all_users:
            uid = p["user_id"]
            if uid not in user_avgs:
                user_avgs[uid] = []
            if p["accuracy"]:
                user_avgs[uid].append(p["accuracy"])
        
        my_avg = sum(accuracies) / len(accuracies) if accuracies else 0
        higher = sum(1 for uid, accs in user_avgs.items() if uid != user_id and sum(accs)/len(accs) > my_avg)
        rank = higher + 1
        percentile = round((1 - (rank - 1) / max(len(user_avgs), 1)) * 100, 1)
    
    # Accuracy trend (last 10)
    trend = []
    for p in settled[:10]:
        trend.append({
            "date": p.get("week_end_date"),
            "accuracy": p.get("accuracy"),
            "tokens": p.get("tokens_earned")
        })
    
    avg_accuracy = sum(accuracies) / len(accuracies) if accuracies else 0
    
    return UserPredictionStats(
        user_id=user_id,
        total_predictions=len(predictions),
        settled_predictions=len(settled),
        avg_accuracy=round(avg_accuracy, 1),
        best_accuracy=round(max(accuracies) if accuracies else 0, 1),
        worst_accuracy=round(min(accuracies) if accuracies else 0, 1),
        total_tokens_earned=tokens_earned,
        total_tokens_staked=tokens_staked,
        current_streak=current_streak,
        longest_streak=longest_streak,
        rank=rank,
        percentile=percentile,
        badges=_get_badges(avg_accuracy, len(settled)),
        accuracy_trend=trend,
        next_milestone=_get_next_milestone(len(settled), avg_accuracy)
    )


# ============================================
# HELPER FUNCTIONS
# ============================================

def _get_badges(avg_accuracy: float, total_predictions: int) -> List[str]:
    """Calculate earned badges based on stats."""
    badges = []
    
    if avg_accuracy >= 95:
        badges.append("🎯 Precision Master")
    elif avg_accuracy >= 90:
        badges.append("⭐ Accuracy Elite")
    elif avg_accuracy >= 80:
        badges.append("🔥 Sharp Predictor")
    
    if total_predictions >= 50:
        badges.append("👑 Prediction Veteran")
    elif total_predictions >= 25:
        badges.append("🏆 Dedicated Predictor")
    elif total_predictions >= 10:
        badges.append("📊 Rising Predictor")
    elif total_predictions >= 5:
        badges.append("🌱 Prediction Rookie")
    
    return badges


def _get_next_milestone(total: int, accuracy: float) -> Dict[str, Any]:
    """Calculate next milestone for user."""
    milestones = [
        (5, "predictions", "Rookie"),
        (10, "predictions", "Rising Star"),
        (25, "predictions", "Dedicated"),
        (50, "predictions", "Veteran"),
        (100, "predictions", "Legend")
    ]
    
    for target, mtype, name in milestones:
        if total < target:
            return {
                "type": mtype,
                "name": name,
                "target": target,
                "current": total,
                "remaining": target - total
            }
    
    # Accuracy milestones
    if accuracy < 90:
        return {
            "type": "accuracy",
            "name": "Accuracy Elite",
            "target": 90,
            "current": round(accuracy, 1),
            "remaining": round(90 - accuracy, 1)
        }
    
    return {"type": "complete", "message": "All milestones achieved! 🏆"}


@router.get("/health")
async def prediction_health():
    """Health check for prediction game."""
    return {
        "status": "healthy",
        "service": "prediction_game",
        "database_connected": SUPABASE_URL is not None,
        "features": [
            "create_prediction",
            "settle_prediction",
            "leaderboard",
            "user_stats",
            "badges",
            "streaks"
        ]
    }
