"""
Carbon Calendar Router - Visual Timeline with Goals, Predictions & Insights
Powered by Google Gemini AI
"""

import os
from typing import List, Optional
from datetime import datetime, timedelta
from calendar import monthrange

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
import httpx

from app.core.logging import get_logger

router = APIRouter()
logger = get_logger(__name__)

SUPABASE_URL = os.getenv("SUPABASE_URL")
SUPABASE_SERVICE_KEY = os.getenv("SUPABASE_SERVICE_ROLE_KEY")
GROQ_API_KEY = os.getenv("GROQ_API_KEY")


class DayData(BaseModel):
    date: str
    co2_kg: float
    receipts_count: int
    level: int  # 0-4 for heat map
    is_goal_met: Optional[bool] = None


class WeekSummary(BaseModel):
    week_number: int
    start_date: str
    end_date: str
    total_co2: float
    daily_avg: float
    best_day: str
    worst_day: str
    days_below_goal: int


class MonthSummary(BaseModel):
    month: str
    year: int
    total_co2: float
    daily_avg: float
    trend: float
    total_receipts: int
    prediction_next_month: float


class GoalProgress(BaseModel):
    daily_goal: float
    weekly_goal: float
    monthly_goal: float
    days_met: int
    total_days: int
    percent_achieved: float
    on_track: bool


class CalendarData(BaseModel):
    user_id: str
    current_month: str
    days: List[DayData]
    week_summary: WeekSummary
    month_summary: MonthSummary
    goal_progress: GoalProgress
    streak: int
    best_streak: int
    heat_map_stats: dict
    ai_insight: Optional[str] = None


class YearlyHeatMap(BaseModel):
    user_id: str
    year: int
    days: List[DayData]
    total_co2: float
    monthly_totals: List[dict]
    yearly_goal: float
    yearly_progress: float


async def get_supabase_headers():
    if not SUPABASE_SERVICE_KEY:
        return None
    return {
        "apikey": SUPABASE_SERVICE_KEY,
        "Authorization": f"Bearer {SUPABASE_SERVICE_KEY}",
        "Content-Type": "application/json"
    }


def get_heat_level(co2_kg: float) -> int:
    if co2_kg == 0:
        return 0
    elif co2_kg < 2:
        return 1
    elif co2_kg < 5:
        return 2
    elif co2_kg < 10:
        return 3
    else:
        return 4


# Default goals (can be personalized)
DEFAULT_DAILY_GOAL = 5.0  # kg CO2
DEFAULT_WEEKLY_GOAL = 25.0
DEFAULT_MONTHLY_GOAL = 100.0


@router.get(
    "/{user_id}",
    response_model=CalendarData,
    summary="Get calendar data with goals and insights"
)
async def get_calendar(user_id: str, year: Optional[int] = None, month: Optional[int] = None):
    """Get calendar data with CO₂, goals, predictions, and AI insights."""
    logger.info(f"Fetching calendar for user: {user_id}")
    
    now = datetime.utcnow()
    target_year = year or now.year
    target_month = month or now.month
    
    # Get receipts for this month
    headers = await get_supabase_headers()
    receipts = []
    
    if headers:
        try:
            start_date = datetime(target_year, target_month, 1)
            _, last_day = monthrange(target_year, target_month)
            end_date = datetime(target_year, target_month, last_day, 23, 59, 59)
            
            async with httpx.AsyncClient(timeout=30.0) as client:
                response = await client.get(
                    f"{SUPABASE_URL}/rest/v1/receipts",
                    headers=headers,
                    params={
                        "user_id": f"eq.{user_id}",
                        "created_at": f"gte.{start_date.isoformat()}",
                        "order": "created_at.asc"
                    }
                )
                if response.status_code == 200:
                    all_receipts = response.json()
                    receipts = [r for r in all_receipts if r.get("created_at", "")[:7] == f"{target_year}-{target_month:02d}"]
        except Exception as e:
            logger.warning(f"Could not fetch receipts: {e}")
    
    # Build daily data
    _, last_day = monthrange(target_year, target_month)
    days = []
    daily_co2 = {}
    daily_counts = {}
    
    for receipt in receipts:
        if receipt.get("created_at"):
            date_str = receipt["created_at"][:10]
            co2 = receipt.get("total_co2", 0) or 0
            daily_co2[date_str] = daily_co2.get(date_str, 0) + co2
            daily_counts[date_str] = daily_counts.get(date_str, 0) + 1
    
    days_met_goal = 0
    for day in range(1, last_day + 1):
        date = datetime(target_year, target_month, day)
        date_str = date.strftime("%Y-%m-%d")
        co2 = daily_co2.get(date_str, 0)
        count = daily_counts.get(date_str, 0)
        is_goal_met = co2 <= DEFAULT_DAILY_GOAL if co2 > 0 else None
        
        if is_goal_met:
            days_met_goal += 1
        
        days.append(DayData(
            date=date_str,
            co2_kg=round(co2, 2),
            receipts_count=count,
            level=get_heat_level(co2),
            is_goal_met=is_goal_met
        ))
    
    # Calculate summaries
    total_co2 = sum(d.co2_kg for d in days)
    days_with_data = [d for d in days if d.co2_kg > 0]
    
    # Week summary (current week)
    today = now.day if now.month == target_month and now.year == target_year else last_day
    week_start = max(1, today - now.weekday())
    week_days = [d for d in days if week_start <= int(d.date[-2:]) <= today]
    week_co2 = sum(d.co2_kg for d in week_days)
    week_days_below_goal = len([d for d in week_days if d.is_goal_met])
    
    best_day = min(week_days, key=lambda d: d.co2_kg).date if week_days else ""
    worst_day = max(week_days, key=lambda d: d.co2_kg).date if week_days else ""
    
    week_summary = WeekSummary(
        week_number=(today - 1) // 7 + 1,
        start_date=f"{target_year}-{target_month:02d}-{week_start:02d}",
        end_date=f"{target_year}-{target_month:02d}-{today:02d}",
        total_co2=round(week_co2, 2),
        daily_avg=round(week_co2 / len(week_days), 2) if week_days else 0,
        best_day=best_day,
        worst_day=worst_day,
        days_below_goal=week_days_below_goal
    )
    
    # Prediction for next month (simple linear extrapolation)
    daily_avg = total_co2 / len(days_with_data) if days_with_data else 0
    prediction_next = daily_avg * 30
    
    # Month summary
    month_summary = MonthSummary(
        month=datetime(target_year, target_month, 1).strftime("%B"),
        year=target_year,
        total_co2=round(total_co2, 2),
        daily_avg=round(daily_avg, 2),
        trend=0,
        total_receipts=len(receipts),
        prediction_next_month=round(prediction_next, 2)
    )
    
    # Goal progress
    total_active_days = len(days_with_data)
    goal_progress = GoalProgress(
        daily_goal=DEFAULT_DAILY_GOAL,
        weekly_goal=DEFAULT_WEEKLY_GOAL,
        monthly_goal=DEFAULT_MONTHLY_GOAL,
        days_met=days_met_goal,
        total_days=total_active_days,
        percent_achieved=round(days_met_goal / total_active_days * 100, 1) if total_active_days > 0 else 0,
        on_track=total_co2 <= (DEFAULT_DAILY_GOAL * today)
    )
    
    # Calculate streak
    streak = 0
    for d in reversed(days[:today]):
        if d.receipts_count > 0:
            streak += 1
        else:
            break
    
    # Heat map stats
    heat_stats = {
        "low_days": len([d for d in days if d.level == 1]),
        "medium_days": len([d for d in days if d.level == 2]),
        "high_days": len([d for d in days if d.level == 3]),
        "very_high_days": len([d for d in days if d.level == 4]),
        "no_data_days": len([d for d in days if d.level == 0])
    }
    
    # Generate AI insight
    ai_insight = await _generate_calendar_insight(days_with_data, total_co2, streak, goal_progress)
    
    return CalendarData(
        user_id=user_id,
        current_month=f"{target_year}-{target_month:02d}",
        days=days,
        week_summary=week_summary,
        month_summary=month_summary,
        goal_progress=goal_progress,
        streak=streak,
        best_streak=streak,
        heat_map_stats=heat_stats,
        ai_insight=ai_insight
    )


async def _generate_calendar_insight(days: List[DayData], total_co2: float, streak: int, goal: GoalProgress) -> str:
    """Generate AI insight for calendar view using Groq."""
    if not GROQ_API_KEY or not days:
        return _get_fallback_insight(total_co2, streak, goal)
    
    try:
        prompt = f"""You are Sage, an eco-shopping assistant. Generate a short (1-2 sentence) personalized insight about this user's carbon footprint trends.

Data:
- Total CO2 this month: {total_co2:.1f} kg
- Days tracked: {len(days)}
- Current streak: {streak} days
- Goal achievement: {goal.percent_achieved:.0f}%
- On track: {goal.on_track}

Be encouraging if they're doing well, or gently motivational if they need improvement. Use one emoji. Keep it SHORT."""

        headers = {
            "Authorization": f"Bearer {GROQ_API_KEY}",
            "Content-Type": "application/json",
        }
        
        payload = {
            "model": "llama-3.3-70b-versatile",
            "messages": [{"role": "user", "content": prompt}],
            "max_tokens": 80,
            "temperature": 0.7,
        }
        
        async with httpx.AsyncClient(timeout=15.0) as client:
            response = await client.post(
                "https://api.groq.com/openai/v1/chat/completions",
                headers=headers,
                json=payload
            )
            if response.status_code == 200:
                result = response.json()
                return result["choices"][0]["message"]["content"]
    except Exception as e:
        logger.warning(f"Could not generate AI insight: {e}")
    
    return _get_fallback_insight(total_co2, streak, goal)


def _get_fallback_insight(total_co2: float, streak: int, goal: GoalProgress) -> str:
    if goal.percent_achieved >= 80:
        return f"🌟 Amazing work! You've met your goal {goal.percent_achieved:.0f}% of days. Keep crushing it!"
    elif streak >= 5:
        return f"🔥 {streak}-day streak! Your consistency is making a real impact on the planet."
    elif total_co2 < 50:
        return "🌱 Great start this month! Every low-carbon choice adds up."
    else:
        return "💪 Keep tracking! Awareness is the first step to reducing your footprint."


@router.get(
    "/{user_id}/heatmap/{year}",
    response_model=YearlyHeatMap,
    summary="Get yearly heat map with goals"
)
async def get_yearly_heatmap(user_id: str, year: int):
    """Get full year heat map data with yearly goal progress."""
    logger.info(f"Fetching yearly heatmap for {user_id}, year {year}")
    
    all_days = []
    monthly_totals = []
    
    for month in range(1, 13):
        calendar_data = await get_calendar(user_id, year, month)
        all_days.extend(calendar_data.days)
        monthly_totals.append({
            "month": datetime(year, month, 1).strftime("%b"),
            "total_co2": calendar_data.month_summary.total_co2,
            "goal_met": calendar_data.goal_progress.on_track
        })
    
    yearly_total = sum(d.co2_kg for d in all_days)
    yearly_goal = DEFAULT_MONTHLY_GOAL * 12
    
    return YearlyHeatMap(
        user_id=user_id,
        year=year,
        days=all_days,
        total_co2=yearly_total,
        monthly_totals=monthly_totals,
        yearly_goal=yearly_goal,
        yearly_progress=round(yearly_total / yearly_goal * 100, 1) if yearly_goal > 0 else 0
    )


@router.get("/{user_id}/goals", summary="Get and manage user goals")
async def get_goals(user_id: str):
    """Get user's carbon goals."""
    return {
        "user_id": user_id,
        "daily_goal_kg": DEFAULT_DAILY_GOAL,
        "weekly_goal_kg": DEFAULT_WEEKLY_GOAL,
        "monthly_goal_kg": DEFAULT_MONTHLY_GOAL,
        "yearly_goal_kg": DEFAULT_MONTHLY_GOAL * 12,
        "tips": [
            "Start with small changes - swap one meat meal per week",
            "Buy local produce to reduce transport emissions",
            "Track consistently to see your real impact"
        ]
    }


@router.get("/{user_id}/predictions", summary="Get CO2 predictions")
async def get_predictions(user_id: str):
    """Get predictions for future months based on current trends."""
    now = datetime.utcnow()
    current = await get_calendar(user_id, now.year, now.month)
    
    daily_avg = current.month_summary.daily_avg
    
    predictions = []
    for i in range(1, 4):  # Next 3 months
        future_date = now + timedelta(days=30 * i)
        predictions.append({
            "month": future_date.strftime("%B %Y"),
            "predicted_co2": round(daily_avg * 30, 2),
            "vs_goal": round(daily_avg * 30 - DEFAULT_MONTHLY_GOAL, 2),
            "on_track": daily_avg * 30 <= DEFAULT_MONTHLY_GOAL
        })
    
    return {
        "user_id": user_id,
        "current_daily_avg": daily_avg,
        "predictions": predictions,
        "recommendation": "Reduce daily average by 0.5 kg to consistently meet monthly goals" if daily_avg > DEFAULT_DAILY_GOAL else "Great job! You're on track to meet your goals."
    }


@router.get("/{user_id}/trends", summary="Get CO₂ trends analysis")
async def get_trends(user_id: str, period: str = "month"):
    """Get trend analysis for user's carbon footprint."""
    now = datetime.utcnow()
    
    if period == "week":
        current = await get_calendar(user_id, now.year, now.month)
        return {
            "period": "week",
            "current_total": current.week_summary.total_co2,
            "daily_avg": current.week_summary.daily_avg,
            "best_day": current.week_summary.best_day,
            "worst_day": current.week_summary.worst_day,
            "days_below_goal": current.week_summary.days_below_goal,
            "streak": current.streak
        }
    else:
        current = await get_calendar(user_id, now.year, now.month)
        
        prev_month = now.month - 1 if now.month > 1 else 12
        prev_year = now.year if now.month > 1 else now.year - 1
        previous = await get_calendar(user_id, prev_year, prev_month)
        
        trend = 0
        if previous.month_summary.total_co2 > 0:
            trend = ((current.month_summary.total_co2 - previous.month_summary.total_co2) 
                    / previous.month_summary.total_co2 * 100)
        
        return {
            "period": "month",
            "current_month": current.month_summary.month,
            "current_total": current.month_summary.total_co2,
            "previous_month": previous.month_summary.month,
            "previous_total": previous.month_summary.total_co2,
            "trend_percent": round(trend, 1),
            "improved": trend < 0,
            "goal_progress": current.goal_progress.percent_achieved
        }


@router.get("/health")
async def health():
    return {
        "status": "healthy",
        "supabase_configured": bool(SUPABASE_URL and SUPABASE_SERVICE_KEY),
        "ai_configured": bool(GROQ_API_KEY)
    }
