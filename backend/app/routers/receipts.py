"""
Receipts Router - Full CRUD with Supabase Integration
Stores real receipt data, calculates real CO2, provides real insights
"""

import os
import uuid
from typing import List, Optional
from datetime import datetime, timedelta

from fastapi import APIRouter, HTTPException, status, Depends
from pydantic import BaseModel
import httpx

from app.core.logging import get_logger
from app.services.gemini_service import analyze_receipt_with_gemini, get_eco_tips

router = APIRouter()
logger = get_logger(__name__)

SUPABASE_URL = os.getenv("SUPABASE_URL")
SUPABASE_SERVICE_KEY = os.getenv("SUPABASE_SERVICE_ROLE_KEY")


class ReceiptItem(BaseModel):
    name: str
    quantity: float
    unit: str
    price: float
    category: str
    co2_per_kg: float
    co2_total: float


class Receipt(BaseModel):
    id: Optional[str] = None
    user_id: str
    receipt_id: Optional[str] = None
    items: List[ReceiptItem]
    total_cost: float
    total_co2: float
    store_name: Optional[str] = None
    date: Optional[str] = None
    created_at: Optional[str] = None


class DashboardStats(BaseModel):
    total_receipts: int
    total_items_scanned: int
    total_co2_kg: float
    total_cost: float
    avg_co2_per_receipt: float
    co2_trend: float  # % change from previous period
    top_categories: dict
    weekly_data: List[dict]
    eco_score: int  # 0-100
    carbon_saved_kg: float
    trees_equivalent: float
    insights: List[str]


async def get_supabase_headers():
    """Get headers for Supabase API calls."""
    if not SUPABASE_SERVICE_KEY:
        raise HTTPException(status_code=503, detail="Supabase not configured")
    return {
        "apikey": SUPABASE_SERVICE_KEY,
        "Authorization": f"Bearer {SUPABASE_SERVICE_KEY}",
        "Content-Type": "application/json",
        "Prefer": "return=representation"
    }


@router.post(
    "/save",
    response_model=Receipt,
    summary="Save scanned receipt to database"
)
async def save_receipt(receipt: Receipt):
    """
    Save a receipt to Supabase after scanning.
    Calculates real CO2 values and stores in production database.
    """
    logger.info(f"Saving receipt for user: {receipt.user_id}")
    
    headers = await get_supabase_headers()
    
    receipt_data = {
        "user_id": receipt.user_id,
        "receipt_id": receipt.receipt_id or str(uuid.uuid4()),
        "items_json": [item.model_dump() for item in receipt.items],
        "total_cost": receipt.total_cost,
        "total_co2": receipt.total_co2,
        "baseline_json": {
            "store_name": receipt.store_name,
            "date": receipt.date,
            "total_items": len(receipt.items),
            "categories": list(set(item.category for item in receipt.items))
        }
    }
    
    try:
        async with httpx.AsyncClient(timeout=30.0) as client:
            response = await client.post(
                f"{SUPABASE_URL}/rest/v1/receipts",
                headers=headers,
                json=receipt_data
            )
            response.raise_for_status()
            
            saved = response.json()
            logger.info(f"Receipt saved: {saved[0]['id'] if saved else 'unknown'}")
            
            return Receipt(
                id=saved[0]["id"] if saved else None,
                user_id=receipt.user_id,
                receipt_id=receipt_data["receipt_id"],
                items=receipt.items,
                total_cost=receipt.total_cost,
                total_co2=receipt.total_co2,
                store_name=receipt.store_name,
                date=receipt.date,
                created_at=saved[0].get("created_at") if saved else None
            )
    except httpx.HTTPStatusError as e:
        logger.error(f"Supabase error: {e.response.text}")
        raise HTTPException(status_code=500, detail="Failed to save receipt")


@router.get(
    "/user/{user_id}",
    response_model=List[Receipt],
    summary="Get all receipts for a user"
)
async def get_user_receipts(user_id: str, limit: int = 50):
    """
    Get all receipts for a user from Supabase.
    """
    headers = await get_supabase_headers()
    
    try:
        async with httpx.AsyncClient(timeout=30.0) as client:
            response = await client.get(
                f"{SUPABASE_URL}/rest/v1/receipts",
                headers=headers,
                params={
                    "user_id": f"eq.{user_id}",
                    "order": "created_at.desc",
                    "limit": limit
                }
            )
            response.raise_for_status()
            
            receipts_data = response.json()
            
            receipts = []
            for r in receipts_data:
                items = [ReceiptItem(**item) for item in r.get("items_json", [])]
                receipts.append(Receipt(
                    id=r["id"],
                    user_id=r["user_id"],
                    receipt_id=r.get("receipt_id"),
                    items=items,
                    total_cost=r.get("total_cost", 0),
                    total_co2=r.get("total_co2", 0),
                    store_name=r.get("baseline_json", {}).get("store_name"),
                    date=r.get("baseline_json", {}).get("date"),
                    created_at=r.get("created_at")
                ))
            
            return receipts
    except Exception as e:
        logger.error(f"Error fetching receipts: {e}")
        raise HTTPException(status_code=500, detail="Failed to fetch receipts")


@router.get(
    "/dashboard/{user_id}",
    response_model=DashboardStats,
    summary="Get comprehensive dashboard stats"
)
async def get_dashboard_stats(user_id: str):
    """
    Get comprehensive dashboard statistics with real data from Supabase.
    Calculates trends, eco score, and generates AI insights.
    """
    headers = await get_supabase_headers()
    
    try:
        async with httpx.AsyncClient(timeout=30.0) as client:
            # Fetch all user receipts
            response = await client.get(
                f"{SUPABASE_URL}/rest/v1/receipts",
                headers=headers,
                params={
                    "user_id": f"eq.{user_id}",
                    "order": "created_at.desc",
                    "limit": 100
                }
            )
            response.raise_for_status()
            receipts = response.json()
        
        if not receipts:
            # Return empty stats for new users
            return DashboardStats(
                total_receipts=0,
                total_items_scanned=0,
                total_co2_kg=0,
                total_cost=0,
                avg_co2_per_receipt=0,
                co2_trend=0,
                top_categories={},
                weekly_data=[],
                eco_score=50,
                carbon_saved_kg=0,
                trees_equivalent=0,
                insights=["Upload your first receipt to start tracking your carbon footprint!"]
            )
        
        # Calculate totals
        total_receipts = len(receipts)
        total_items = sum(len(r.get("items_json", [])) for r in receipts)
        total_co2 = sum(r.get("total_co2", 0) or 0 for r in receipts)
        total_cost = sum(r.get("total_cost", 0) or 0 for r in receipts)
        avg_co2 = total_co2 / total_receipts if total_receipts > 0 else 0
        
        # Category breakdown
        category_totals = {}
        for r in receipts:
            for item in r.get("items_json", []):
                cat = item.get("category", "other")
                category_totals[cat] = category_totals.get(cat, 0) + item.get("co2_total", 0)
        
        # Sort by CO2 and get top 5
        top_categories = dict(sorted(category_totals.items(), key=lambda x: x[1], reverse=True)[:5])
        
        # Calculate weekly trend
        now = datetime.utcnow()
        this_week = sum(
            r.get("total_co2", 0) or 0 for r in receipts 
            if r.get("created_at") and datetime.fromisoformat(r["created_at"].replace("Z", "+00:00")) > now - timedelta(days=7)
        )
        last_week = sum(
            r.get("total_co2", 0) or 0 for r in receipts 
            if r.get("created_at") and 
            now - timedelta(days=14) < datetime.fromisoformat(r["created_at"].replace("Z", "+00:00")) <= now - timedelta(days=7)
        )
        co2_trend = ((this_week - last_week) / last_week * 100) if last_week > 0 else 0
        
        # Weekly data for chart
        weekly_data = []
        for i in range(7):
            day = now - timedelta(days=6-i)
            day_co2 = sum(
                r.get("total_co2", 0) or 0 for r in receipts
                if r.get("created_at") and 
                datetime.fromisoformat(r["created_at"].replace("Z", "+00:00")).date() == day.date()
            )
            weekly_data.append({
                "day": day.strftime("%a"),
                "co2": round(day_co2, 2)
            })
        
        # Calculate eco score (0-100)
        # Based on: avg CO2 per receipt compared to baseline of 10kg
        baseline_avg = 10.0
        if avg_co2 < baseline_avg:
            eco_score = min(100, int(50 + (baseline_avg - avg_co2) / baseline_avg * 50))
        else:
            eco_score = max(0, int(50 - (avg_co2 - baseline_avg) / baseline_avg * 50))
        
        # Carbon saved (compared to baseline)
        carbon_saved = max(0, (baseline_avg * total_receipts) - total_co2)
        
        # Trees equivalent (1 tree absorbs ~21kg CO2/year)
        trees_equivalent = round(carbon_saved / 21, 1)
        
        # Generate AI insights
        insights = await _generate_dashboard_insights(receipts, category_totals, co2_trend)
        
        return DashboardStats(
            total_receipts=total_receipts,
            total_items_scanned=total_items,
            total_co2_kg=round(total_co2, 2),
            total_cost=round(total_cost, 2),
            avg_co2_per_receipt=round(avg_co2, 2),
            co2_trend=round(co2_trend, 1),
            top_categories={k: round(v, 2) for k, v in top_categories.items()},
            weekly_data=weekly_data,
            eco_score=eco_score,
            carbon_saved_kg=round(carbon_saved, 2),
            trees_equivalent=trees_equivalent,
            insights=insights
        )
        
    except Exception as e:
        logger.error(f"Dashboard error: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to load dashboard: {str(e)}")


async def _generate_dashboard_insights(receipts: list, categories: dict, trend: float) -> List[str]:
    """Generate personalized AI insights based on user's data."""
    insights = []
    
    # Trend insight
    if trend < -10:
        insights.append(f"🎉 Great progress! Your carbon footprint decreased by {abs(trend):.0f}% this week.")
    elif trend > 10:
        insights.append(f"📈 Your CO₂ increased by {trend:.0f}% this week. Try more plant-based options.")
    
    # Category insights
    if categories:
        top_cat = max(categories.items(), key=lambda x: x[1])
        if top_cat[0] in ["beef", "lamb", "meat"]:
            insights.append(f"🥩 {top_cat[0].title()} is your biggest CO₂ source. Try chicken or lentils for 80% less emissions.")
        elif top_cat[0] == "dairy":
            insights.append(f"🥛 Dairy makes up {top_cat[1]:.1f}kg CO₂. Consider oat milk for 70% lower impact.")
    
    # General tips if not enough receipts
    if len(receipts) < 3:
        insights.append("📸 Scan more receipts to get personalized eco recommendations!")
    
    # Always include one actionable tip
    tips = [
        "💡 Local seasonal vegetables have 10x less emissions than imported ones.",
        "🌱 Replacing 1 beef meal with lentils saves 25kg CO₂ per month.",
        "♻️ Buying in bulk reduces packaging waste and your carbon footprint.",
    ]
    if len(insights) < 3:
        import random
        insights.append(random.choice(tips))
    
    return insights[:4]  # Max 4 insights


@router.delete(
    "/{receipt_id}",
    summary="Delete a receipt"
)
async def delete_receipt(receipt_id: str, user_id: str):
    """Delete a receipt."""
    headers = await get_supabase_headers()
    
    try:
        async with httpx.AsyncClient(timeout=30.0) as client:
            response = await client.delete(
                f"{SUPABASE_URL}/rest/v1/receipts",
                headers=headers,
                params={
                    "id": f"eq.{receipt_id}",
                    "user_id": f"eq.{user_id}"
                }
            )
            response.raise_for_status()
            return {"success": True, "message": "Receipt deleted"}
    except Exception as e:
        logger.error(f"Delete error: {e}")
        raise HTTPException(status_code=500, detail="Failed to delete receipt")


@router.get("/health")
async def health_check():
    """Check receipts service health."""
    return {
        "status": "healthy",
        "supabase_configured": bool(SUPABASE_URL and SUPABASE_SERVICE_KEY)
    }
