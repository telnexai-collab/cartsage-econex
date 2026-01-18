"""
Receipt Comparison Router - In-Depth Analysis with Trends & AI Insights
Comprehensive comparison with weekly/monthly trends and GROQ-powered recommendations
"""

import os
import json
import re
from typing import List, Optional
from datetime import datetime, timedelta
from collections import defaultdict

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
import httpx

from app.core.logging import get_logger

router = APIRouter()
logger = get_logger(__name__)

SUPABASE_URL = os.getenv("SUPABASE_URL")
SUPABASE_SERVICE_KEY = os.getenv("SUPABASE_SERVICE_ROLE_KEY")
GROQ_API_KEY = os.getenv("GROQ_API_KEY")
GROQ_API_URL = "https://api.groq.com/openai/v1/chat/completions"


class ItemComparison(BaseModel):
    name: str
    original_co2: float
    alternative_name: Optional[str] = None
    alternative_co2: Optional[float] = None
    potential_savings: float
    savings_percent: float
    category: str = "other"
    impact_level: str = "low"  # low, medium, high


class ReceiptComparison(BaseModel):
    receipt_id: str
    date: str
    store: Optional[str] = None
    original_co2: float
    optimized_co2: float
    potential_savings: float
    savings_percent: float
    item_comparisons: List[ItemComparison]
    eco_score: int  # 0-100


class TrendData(BaseModel):
    period: str
    total_co2: float
    receipt_count: int
    avg_per_receipt: float
    change_percent: Optional[float] = None
    best_day: Optional[str] = None
    worst_day: Optional[str] = None


class CategoryBreakdown(BaseModel):
    category: str
    total_co2: float
    percentage: float
    item_count: int
    alternative_savings: float


class ComparisonResult(BaseModel):
    receipts: List[ReceiptComparison]
    total_original_co2: float
    total_optimized_co2: float
    total_potential_savings: float
    overall_savings_percent: float
    top_swaps: List[dict]
    category_breakdown: List[CategoryBreakdown]
    weekly_trend: Optional[TrendData] = None
    monthly_trend: Optional[TrendData] = None
    ai_insights: List[dict]
    personalized_tips: List[str]
    eco_score: int


class WhatIfScenario(BaseModel):
    scenario_name: str
    description: str
    icon: str
    difficulty: str
    original_co2: float
    new_co2: float
    savings: float
    savings_percent: float
    changes: List[dict]
    weekly_impact: float
    yearly_impact: float
    tree_equivalent: float


class TrendAnalysis(BaseModel):
    user_id: str
    period: str
    data_points: List[dict]
    overall_trend: str  # improving, stable, declining
    trend_percent: float
    best_period: dict
    worst_period: dict
    recommendations: List[str]


# Comprehensive alternative mappings
ALTERNATIVES_DB = {
    # Meat
    "beef": {"alt": "lentils", "co2": 0.9, "original": 27.0, "category": "meat"},
    "lamb": {"alt": "chickpeas", "co2": 0.7, "original": 24.0, "category": "meat"},
    "mutton": {"alt": "rajma", "co2": 0.8, "original": 24.0, "category": "meat"},
    "pork": {"alt": "tofu", "co2": 2.0, "original": 12.1, "category": "meat"},
    "chicken": {"alt": "soya chunks", "co2": 1.5, "original": 6.9, "category": "meat"},
    "bacon": {"alt": "tempeh bacon", "co2": 1.2, "original": 12.1, "category": "meat"},
    "sausage": {"alt": "plant sausage", "co2": 1.5, "original": 10.0, "category": "meat"},
    
    # Dairy
    "cheese": {"alt": "nutritional yeast", "co2": 1.5, "original": 13.5, "category": "dairy"},
    "paneer": {"alt": "tofu", "co2": 2.0, "original": 8.0, "category": "dairy"},
    "butter": {"alt": "coconut oil", "co2": 2.5, "original": 9.0, "category": "dairy"},
    "milk": {"alt": "oat milk", "co2": 0.9, "original": 3.2, "category": "dairy"},
    "cream": {"alt": "coconut cream", "co2": 2.0, "original": 7.0, "category": "dairy"},
    "ghee": {"alt": "olive oil", "co2": 3.5, "original": 8.5, "category": "dairy"},
    "yogurt": {"alt": "coconut yogurt", "co2": 1.0, "original": 2.2, "category": "dairy"},
    
    # Grains
    "rice": {"alt": "millets", "co2": 0.6, "original": 2.7, "category": "grains"},
    "basmati rice": {"alt": "quinoa", "co2": 0.9, "original": 2.7, "category": "grains"},
    
    # Beverages
    "coffee": {"alt": "chicory", "co2": 1.0, "original": 17.0, "category": "beverages"},
    
    # Seafood
    "prawns": {"alt": "mushrooms", "co2": 0.8, "original": 12.0, "category": "seafood"},
    "shrimp": {"alt": "jackfruit", "co2": 0.5, "original": 12.0, "category": "seafood"},
}


async def get_supabase_headers():
    if not SUPABASE_SERVICE_KEY:
        return None
    return {
        "apikey": SUPABASE_SERVICE_KEY,
        "Authorization": f"Bearer {SUPABASE_SERVICE_KEY}",
        "Content-Type": "application/json"
    }


async def get_user_receipts(user_id: str, days: int = 30) -> List[dict]:
    """Fetch user receipts from Supabase."""
    headers = await get_supabase_headers()
    if not headers:
        return []
    
    try:
        since = (datetime.utcnow() - timedelta(days=days)).isoformat()
        async with httpx.AsyncClient(timeout=30.0) as client:
            response = await client.get(
                f"{SUPABASE_URL}/rest/v1/receipts",
                headers=headers,
                params={
                    "user_id": f"eq.{user_id}",
                    "created_at": f"gte.{since}",
                    "order": "created_at.desc"
                }
            )
            if response.status_code == 200:
                return response.json()
    except Exception as e:
        logger.warning(f"Could not fetch receipts: {e}")
    return []


async def generate_ai_insights(user_id: str, total_co2: float, category_data: dict, top_swaps: list) -> List[dict]:
    """Generate personalized AI insights using Groq."""
    if not GROQ_API_KEY:
        return [{"type": "tip", "title": "Track More", "content": "Scan more receipts to get personalized insights!"}]
    
    prompt = f"""Analyze this shopping data and provide 3-4 specific, actionable insights:

Total CO2: {total_co2:.1f} kg
Category breakdown: {json.dumps(category_data)}
Top swap opportunities: {json.dumps(top_swaps[:3])}

Return JSON array with insights:
[
  {{"type": "warning|tip|success|info", "title": "short title", "content": "specific actionable advice", "impact": "high|medium|low"}}
]

Focus on:
- Specific product swaps with exact savings
- Patterns in their shopping (if high meat/dairy)
- Realistic achievable changes
- Positive reinforcement for good choices

Return ONLY valid JSON array, no markdown."""

    try:
        headers = {
            "Authorization": f"Bearer {GROQ_API_KEY}",
            "Content-Type": "application/json"
        }
        
        async with httpx.AsyncClient(timeout=30.0) as client:
            response = await client.post(
                GROQ_API_URL,
                headers=headers,
                json={
                    "model": "llama-3.3-70b-versatile",
                    "messages": [
                        {"role": "system", "content": "You are an eco-advisor. Return only valid JSON arrays."},
                        {"role": "user", "content": prompt}
                    ],
                    "temperature": 0.4,
                    "max_tokens": 1000
                }
            )
            if response.status_code == 200:
                result = response.json()
                if "choices" in result and len(result["choices"]) > 0:
                    text = result["choices"][0]["message"]["content"]
                    # Clean markdown
                    if "```json" in text:
                        text = text.split("```json")[1].split("```")[0]
                    elif "```" in text:
                        text = text.split("```")[1].split("```")[0]
                    json_match = re.search(r'\[[\s\S]*\]', text.strip())
                    if json_match:
                        return json.loads(json_match.group())
    except Exception as e:
        logger.warning(f"AI insights error: {e}")
    
    # Fallback insights
    return [
        {"type": "tip", "title": "Reduce Meat", "content": "Cutting meat by 50% could save 10+ kg CO₂ weekly", "impact": "high"},
        {"type": "info", "title": "Local First", "content": "Buying local reduces transport emissions by up to 80%", "impact": "medium"}
    ]


def calculate_eco_score(original_co2: float, potential_savings: float, receipt_count: int) -> int:
    """Calculate overall eco score 0-100."""
    if receipt_count == 0:
        return 50
    
    avg_per_receipt = original_co2 / receipt_count
    savings_ratio = potential_savings / original_co2 if original_co2 > 0 else 0
    
    # Lower average and lower potential savings = higher score
    base_score = max(0, 100 - (avg_per_receipt * 5))
    savings_penalty = savings_ratio * 30  # More room for improvement = lower score
    
    return min(100, max(0, int(base_score - savings_penalty)))


@router.get("/analyze/{user_id}", response_model=ComparisonResult)
async def analyze_receipts(user_id: str, days: int = 30):
    """Comprehensive receipt analysis with trends and AI insights."""
    logger.info(f"Analyzing receipts for user: {user_id}")
    
    receipts = await get_user_receipts(user_id, days)
    
    comparisons = []
    total_original = 0
    total_optimized = 0
    all_swaps = []
    category_totals = defaultdict(lambda: {"co2": 0, "count": 0, "savings": 0})
    daily_totals = defaultdict(float)
    
    for receipt in receipts:
        items = receipt.get("items", [])
        item_comparisons = []
        receipt_original = 0
        receipt_optimized = 0
        
        date_str = receipt.get("created_at", "")[:10]
        
        for item in items:
            name = item.get("name", "").lower().strip()
            co2 = item.get("co2_total", 0) or item.get("co2_kg", 0) or 0
            category = item.get("category", "other").lower()
            receipt_original += co2
            daily_totals[date_str] += co2
            
            # Track category
            category_totals[category]["co2"] += co2
            category_totals[category]["count"] += 1
            
            # Check alternatives
            alt_found = False
            for key, alt_info in ALTERNATIVES_DB.items():
                if key in name:
                    quantity_factor = co2 / alt_info["original"] if alt_info["original"] > 0 else 1
                    alt_co2 = alt_info["co2"] * quantity_factor
                    savings = co2 - alt_co2
                    
                    impact = "high" if co2 > 5 else "medium" if co2 > 2 else "low"
                    
                    item_comparisons.append(ItemComparison(
                        name=name.title(),
                        original_co2=round(co2, 2),
                        alternative_name=alt_info["alt"].title(),
                        alternative_co2=round(alt_co2, 2),
                        potential_savings=round(savings, 2),
                        savings_percent=round((savings / co2) * 100, 1) if co2 > 0 else 0,
                        category=alt_info["category"],
                        impact_level=impact
                    ))
                    
                    receipt_optimized += alt_co2
                    category_totals[category]["savings"] += savings
                    
                    all_swaps.append({
                        "original": name.title(),
                        "alternative": alt_info["alt"].title(),
                        "savings": round(savings, 2),
                        "category": alt_info["category"]
                    })
                    alt_found = True
                    break
            
            if not alt_found:
                item_comparisons.append(ItemComparison(
                    name=name.title(),
                    original_co2=round(co2, 2),
                    potential_savings=0,
                    savings_percent=0,
                    category=category
                ))
                receipt_optimized += co2
        
        receipt_savings = receipt_original - receipt_optimized
        eco_score = calculate_eco_score(receipt_original, receipt_savings, 1)
        
        comparisons.append(ReceiptComparison(
            receipt_id=receipt.get("receipt_id", receipt.get("id", "unknown")),
            date=date_str,
            store=receipt.get("store_name"),
            original_co2=round(receipt_original, 2),
            optimized_co2=round(receipt_optimized, 2),
            potential_savings=round(receipt_savings, 2),
            savings_percent=round((receipt_savings / receipt_original) * 100, 1) if receipt_original > 0 else 0,
            item_comparisons=item_comparisons,
            eco_score=eco_score
        ))
        
        total_original += receipt_original
        total_optimized += receipt_optimized
    
    total_savings = total_original - total_optimized
    
    # Category breakdown
    category_breakdown = []
    for cat, data in sorted(category_totals.items(), key=lambda x: x[1]["co2"], reverse=True):
        if data["co2"] > 0:
            category_breakdown.append(CategoryBreakdown(
                category=cat.title(),
                total_co2=round(data["co2"], 2),
                percentage=round((data["co2"] / total_original) * 100, 1) if total_original > 0 else 0,
                item_count=data["count"],
                alternative_savings=round(data["savings"], 2)
            ))
    
    # Top swaps
    all_swaps.sort(key=lambda x: x["savings"], reverse=True)
    top_swaps = all_swaps[:5]
    
    # Weekly trend
    now = datetime.utcnow()
    this_week_start = now - timedelta(days=7)
    last_week_start = now - timedelta(days=14)
    
    this_week_co2 = sum(co2 for date, co2 in daily_totals.items() if date >= this_week_start.strftime("%Y-%m-%d"))
    last_week_co2 = sum(co2 for date, co2 in daily_totals.items() 
                        if last_week_start.strftime("%Y-%m-%d") <= date < this_week_start.strftime("%Y-%m-%d"))
    
    week_change = ((this_week_co2 - last_week_co2) / last_week_co2 * 100) if last_week_co2 > 0 else 0
    
    weekly_trend = TrendData(
        period="week",
        total_co2=round(this_week_co2, 2),
        receipt_count=len([c for c in comparisons if c.date >= this_week_start.strftime("%Y-%m-%d")]),
        avg_per_receipt=round(this_week_co2 / max(1, len(comparisons)), 2),
        change_percent=round(week_change, 1),
        best_day=min(daily_totals.keys(), key=lambda k: daily_totals[k]) if daily_totals else None,
        worst_day=max(daily_totals.keys(), key=lambda k: daily_totals[k]) if daily_totals else None
    )
    
    # AI insights
    category_dict = {cat: data["co2"] for cat, data in category_totals.items()}
    ai_insights = await generate_ai_insights(user_id, total_original, category_dict, top_swaps)
    
    # Personalized tips
    personalized_tips = []
    if category_totals.get("meat", {}).get("co2", 0) > total_original * 0.3:
        personalized_tips.append("🥩 Meat accounts for >30% of your footprint. Try Meatless Mondays!")
    if category_totals.get("dairy", {}).get("co2", 0) > total_original * 0.2:
        personalized_tips.append("🥛 Consider oat or almond milk for 70% less emissions")
    if len(receipts) > 10:
        personalized_tips.append("📈 Great tracking! You've scanned enough for accurate insights")
    
    overall_eco_score = calculate_eco_score(total_original, total_savings, len(receipts))
    
    return ComparisonResult(
        receipts=comparisons,
        total_original_co2=round(total_original, 2),
        total_optimized_co2=round(total_optimized, 2),
        total_potential_savings=round(total_savings, 2),
        overall_savings_percent=round((total_savings / total_original) * 100, 1) if total_original > 0 else 0,
        top_swaps=top_swaps,
        category_breakdown=category_breakdown,
        weekly_trend=weekly_trend,
        ai_insights=ai_insights,
        personalized_tips=personalized_tips,
        eco_score=overall_eco_score
    )


@router.get("/trends/{user_id}", response_model=TrendAnalysis)
async def get_trends(user_id: str, period: str = "weekly", months: int = 3):
    """Get detailed trend analysis over time."""
    logger.info(f"Fetching trends for {user_id}, period: {period}")
    
    receipts = await get_user_receipts(user_id, months * 30)
    
    if period == "daily":
        # Group by day
        data = defaultdict(lambda: {"co2": 0, "count": 0})
        for r in receipts:
            date = r.get("created_at", "")[:10]
            data[date]["co2"] += r.get("total_co2", 0) or 0
            data[date]["count"] += 1
    elif period == "weekly":
        # Group by week
        data = defaultdict(lambda: {"co2": 0, "count": 0})
        for r in receipts:
            date = datetime.fromisoformat(r.get("created_at", "2024-01-01T00:00:00").replace("Z", "+00:00"))
            week_start = date - timedelta(days=date.weekday())
            week_key = week_start.strftime("%Y-W%W")
            data[week_key]["co2"] += r.get("total_co2", 0) or 0
            data[week_key]["count"] += 1
    else:
        # Group by month
        data = defaultdict(lambda: {"co2": 0, "count": 0})
        for r in receipts:
            month = r.get("created_at", "")[:7]
            data[month]["co2"] += r.get("total_co2", 0) or 0
            data[month]["count"] += 1
    
    # Convert to list
    data_points = [
        {"period": k, "total_co2": round(v["co2"], 2), "receipts": v["count"]}
        for k, v in sorted(data.items())
    ]
    
    # Calculate overall trend
    if len(data_points) >= 2:
        first_half = sum(d["total_co2"] for d in data_points[:len(data_points)//2])
        second_half = sum(d["total_co2"] for d in data_points[len(data_points)//2:])
        trend_percent = ((second_half - first_half) / first_half * 100) if first_half > 0 else 0
        
        if trend_percent < -10:
            overall_trend = "improving"
        elif trend_percent > 10:
            overall_trend = "declining"
        else:
            overall_trend = "stable"
    else:
        overall_trend = "stable"
        trend_percent = 0
    
    # Best and worst periods
    best = min(data_points, key=lambda x: x["total_co2"]) if data_points else {}
    worst = max(data_points, key=lambda x: x["total_co2"]) if data_points else {}
    
    # Recommendations based on trend
    recommendations = []
    if overall_trend == "declining":
        recommendations.append("📈 Your carbon footprint is increasing. Review your recent purchases.")
        recommendations.append("🔄 Try one of our what-if scenarios to plan improvements.")
    elif overall_trend == "improving":
        recommendations.append("🎉 Great job! Your footprint is decreasing.")
        recommendations.append("💪 Keep up the good habits!")
    else:
        recommendations.append("📊 Your footprint is stable. Small changes can make a big difference!")
    
    return TrendAnalysis(
        user_id=user_id,
        period=period,
        data_points=data_points,
        overall_trend=overall_trend,
        trend_percent=round(trend_percent, 1),
        best_period=best,
        worst_period=worst,
        recommendations=recommendations
    )


@router.post("/what-if", response_model=WhatIfScenario)
async def what_if_scenario(user_id: str, scenario: str):
    """Calculate detailed what-if scenarios with projections."""
    logger.info(f"Calculating what-if for {user_id}: {scenario}")
    
    receipts = await get_user_receipts(user_id, 30)
    
    total_co2 = 0
    meat_co2 = 0
    dairy_co2 = 0
    grains_co2 = 0
    
    for r in receipts:
        for item in r.get("items", []) or r.get("items_json", []) or []:
            co2 = item.get("co2_total", 0) or item.get("co2_kg", 0) or 0
            total_co2 += co2
            cat = item.get("category", "").lower()
            if cat == "meat":
                meat_co2 += co2
            elif cat == "dairy":
                dairy_co2 += co2
            elif cat == "grains":
                grains_co2 += co2
    
    # Use demo baseline if no real data (average Indian household weekly)
    if total_co2 == 0:
        total_co2 = 25.0  # ~25 kg CO2/week average
        meat_co2 = 8.5    # ~34% from meat
        dairy_co2 = 5.0   # ~20% from dairy
        grains_co2 = 3.5  # ~14% from grains
    
    weeks = max(1, len(set(r.get("created_at", "")[:10] for r in receipts)) / 7) if receipts else 1
    
    scenarios = {
        "vegetarian": {
            "name": "Go Vegetarian",
            "description": "Replace all meat with nutritious plant proteins like lentils, tofu, and beans",
            "icon": "🥗",
            "difficulty": "Medium",
            "factor": meat_co2 * 0.85,
            "changes": [
                {"item": "Chicken → Soya Chunks", "weekly_savings": meat_co2 * 0.3 / weeks},
                {"item": "Mutton → Rajma/Lentils", "weekly_savings": meat_co2 * 0.4 / weeks},
                {"item": "Fish → Mushrooms", "weekly_savings": meat_co2 * 0.15 / weeks}
            ]
        },
        "vegan": {
            "name": "Go Fully Vegan",
            "description": "Eliminate all animal products for maximum impact",
            "icon": "🌱",
            "difficulty": "Hard",
            "factor": (meat_co2 + dairy_co2) * 0.85,
            "changes": [
                {"item": "All meat → Plant proteins", "weekly_savings": meat_co2 * 0.85 / weeks},
                {"item": "Milk → Oat milk", "weekly_savings": dairy_co2 * 0.7 / weeks},
                {"item": "Paneer → Tofu", "weekly_savings": dairy_co2 * 0.15 / weeks}
            ]
        },
        "reduce_meat_50": {
            "name": "Reduce Meat by 50%",
            "description": "A realistic first step - halve your meat consumption",
            "icon": "🍽️",
            "difficulty": "Easy",
            "factor": meat_co2 * 0.5,
            "changes": [
                {"item": "3 meat meals → 1.5 meat + 1.5 plant", "weekly_savings": meat_co2 * 0.5 / weeks}
            ]
        },
        "local_only": {
            "name": "Buy 100% Local",
            "description": "Reduce transport emissions by sourcing locally",
            "icon": "🏪",
            "difficulty": "Medium",
            "factor": total_co2 * 0.25,
            "changes": [
                {"item": "Import goods → Local alternatives", "weekly_savings": total_co2 * 0.25 / weeks}
            ]
        },
        "meatless_mondays": {
            "name": "Meatless Mondays",
            "description": "Start small with one meat-free day per week",
            "icon": "📅",
            "difficulty": "Easy",
            "factor": meat_co2 * 0.14,
            "changes": [
                {"item": "1 day/week meat-free", "weekly_savings": meat_co2 * 0.14 / weeks}
            ]
        },
        "dairy_swap": {
            "name": "Swap to Plant Dairy",
            "description": "Replace cow dairy with oat, almond, or coconut alternatives",
            "icon": "🥛",
            "difficulty": "Easy",
            "factor": dairy_co2 * 0.7,
            "changes": [
                {"item": "Cow milk → Oat milk", "weekly_savings": dairy_co2 * 0.5 / weeks},
                {"item": "Butter → Coconut oil", "weekly_savings": dairy_co2 * 0.2 / weeks}
            ]
        }
    }
    
    s = scenarios.get(scenario, scenarios["reduce_meat_50"])
    savings = s["factor"]
    weekly_savings = savings / weeks
    
    return WhatIfScenario(
        scenario_name=s["name"],
        description=s["description"],
        icon=s["icon"],
        difficulty=s["difficulty"],
        original_co2=round(total_co2, 2),
        new_co2=round(total_co2 - savings, 2),
        savings=round(savings, 2),
        savings_percent=round((savings / total_co2) * 100, 1) if total_co2 > 0 else 0,
        changes=s["changes"],
        weekly_impact=round(weekly_savings, 2),
        yearly_impact=round(weekly_savings * 52, 2),
        tree_equivalent=round(weekly_savings * 52 / 21, 1)  # 21kg CO2 per tree per year
    )


@router.get("/what-if/scenarios")
async def get_all_scenarios():
    """Get all available what-if scenarios."""
    return {
        "scenarios": [
            {"id": "vegetarian", "name": "Go Vegetarian", "icon": "🥗", "difficulty": "Medium"},
            {"id": "vegan", "name": "Go Fully Vegan", "icon": "🌱", "difficulty": "Hard"},
            {"id": "reduce_meat_50", "name": "Reduce Meat 50%", "icon": "🍽️", "difficulty": "Easy"},
            {"id": "local_only", "name": "Buy 100% Local", "icon": "🏪", "difficulty": "Medium"},
            {"id": "meatless_mondays", "name": "Meatless Mondays", "icon": "📅", "difficulty": "Easy"},
            {"id": "dairy_swap", "name": "Plant Dairy Swap", "icon": "🥛", "difficulty": "Easy"}
        ]
    }


@router.get("/compare-two")
async def compare_two_receipts(receipt_id_1: str, receipt_id_2: str, user_id: str):
    """Detailed side-by-side comparison of two receipts."""
    headers = await get_supabase_headers()
    if not headers:
        raise HTTPException(status_code=503, detail="Database not configured")
    
    try:
        async with httpx.AsyncClient(timeout=30.0) as client:
            resp1 = await client.get(
                f"{SUPABASE_URL}/rest/v1/receipts",
                headers=headers,
                params={"receipt_id": f"eq.{receipt_id_1}", "user_id": f"eq.{user_id}"}
            )
            resp2 = await client.get(
                f"{SUPABASE_URL}/rest/v1/receipts",
                headers=headers,
                params={"receipt_id": f"eq.{receipt_id_2}", "user_id": f"eq.{user_id}"}
            )
            
            if resp1.status_code != 200 or resp2.status_code != 200:
                raise HTTPException(status_code=404, detail="Receipt not found")
            
            r1 = resp1.json()[0] if resp1.json() else None
            r2 = resp2.json()[0] if resp2.json() else None
            
            if not r1 or not r2:
                raise HTTPException(status_code=404, detail="Receipt not found")
            
            # Detailed comparison
            items1 = {i.get("name", "").lower(): i for i in r1.get("items", [])}
            items2 = {i.get("name", "").lower(): i for i in r2.get("items", [])}
            
            common_items = set(items1.keys()) & set(items2.keys())
            only_in_1 = set(items1.keys()) - set(items2.keys())
            only_in_2 = set(items2.keys()) - set(items1.keys())
            
            co2_1 = r1.get("total_co2", 0) or 0
            co2_2 = r2.get("total_co2", 0) or 0
            
            return {
                "receipt_1": {
                    "id": receipt_id_1,
                    "date": r1.get("created_at", "")[:10],
                    "store": r1.get("store_name"),
                    "total_co2": round(co2_1, 2),
                    "item_count": len(r1.get("items", [])),
                    "unique_items": list(only_in_1)[:5]
                },
                "receipt_2": {
                    "id": receipt_id_2,
                    "date": r2.get("created_at", "")[:10],
                    "store": r2.get("store_name"),
                    "total_co2": round(co2_2, 2),
                    "item_count": len(r2.get("items", [])),
                    "unique_items": list(only_in_2)[:5]
                },
                "comparison": {
                    "difference": round(co2_1 - co2_2, 2),
                    "percent_difference": round(((co2_1 - co2_2) / co2_2) * 100, 1) if co2_2 > 0 else 0,
                    "better_receipt": receipt_id_1 if co2_1 < co2_2 else receipt_id_2,
                    "common_items_count": len(common_items),
                    "insight": f"Receipt 1 is {'better' if co2_1 < co2_2 else 'worse'} by {abs(co2_1 - co2_2):.1f} kg CO₂"
                }
            }
            
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Compare error: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/health")
async def health():
    return {
        "status": "healthy",
        "alternatives_db": len(ALTERNATIVES_DB),
        "supabase_configured": bool(SUPABASE_URL and SUPABASE_SERVICE_KEY),
        "gemini_configured": bool(GEMINI_API_KEY)
    }
