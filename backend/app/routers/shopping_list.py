"""
Smart Shopping List Router - Production Ready with Supabase Persistence
AI-optimized shopping lists with real database storage - GROQ POWERED
"""

import os
import json
import re
import uuid
from typing import List, Optional
from datetime import datetime

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
import httpx

from app.core.logging import get_logger

router = APIRouter()
logger = get_logger(__name__)

GROQ_API_KEY = os.getenv("GROQ_API_KEY")
GROQ_API_URL = "https://api.groq.com/openai/v1/chat/completions"
SUPABASE_URL = os.getenv("SUPABASE_URL")
SUPABASE_SERVICE_KEY = os.getenv("SUPABASE_SERVICE_ROLE_KEY")


class ShoppingItem(BaseModel):
    name: str
    quantity: float
    unit: str
    category: str
    co2_per_kg: float
    estimated_co2: float
    estimated_price: float
    eco_alternative: Optional[dict] = None


class ShoppingList(BaseModel):
    id: str
    user_id: str
    name: str
    items: List[ShoppingItem]
    total_co2: float
    optimized_co2: float
    co2_savings: float
    total_price: float
    created_at: str
    status: str


class ShoppingListRequest(BaseModel):
    user_id: str
    items: List[dict]
    optimize: bool = True
    budget: Optional[float] = None


# Comprehensive CO2 database (kg CO2 per kg of product)
CO2_DB = {
    # Grains
    "rice": {"co2": 2.7, "price": 50, "category": "grains"},
    "wheat flour": {"co2": 1.4, "price": 45, "category": "grains"},
    "atta": {"co2": 1.4, "price": 45, "category": "grains"},
    "bread": {"co2": 1.4, "price": 40, "category": "grains"},
    "oats": {"co2": 1.6, "price": 150, "category": "grains"},
    "millets": {"co2": 0.6, "price": 80, "category": "grains"},
    "quinoa": {"co2": 0.9, "price": 400, "category": "grains"},
    
    # Vegetables
    "potato": {"co2": 0.5, "price": 30, "category": "vegetables"},
    "tomato": {"co2": 1.4, "price": 40, "category": "vegetables"},
    "onion": {"co2": 0.4, "price": 30, "category": "vegetables"},
    "spinach": {"co2": 0.5, "price": 30, "category": "vegetables"},
    "palak": {"co2": 0.5, "price": 30, "category": "vegetables"},
    "carrot": {"co2": 0.4, "price": 40, "category": "vegetables"},
    "cabbage": {"co2": 0.4, "price": 30, "category": "vegetables"},
    "cauliflower": {"co2": 0.4, "price": 40, "category": "vegetables"},
    "beans": {"co2": 0.8, "price": 60, "category": "vegetables"},
    "brinjal": {"co2": 0.5, "price": 40, "category": "vegetables"},
    "capsicum": {"co2": 0.8, "price": 80, "category": "vegetables"},
    "cucumber": {"co2": 0.4, "price": 30, "category": "vegetables"},
    "lady finger": {"co2": 0.6, "price": 50, "category": "vegetables"},
    "okra": {"co2": 0.6, "price": 50, "category": "vegetables"},
    
    # Dairy
    "milk": {"co2": 3.2, "price": 60, "category": "dairy"},
    "curd": {"co2": 2.2, "price": 50, "category": "dairy"},
    "yogurt": {"co2": 2.2, "price": 50, "category": "dairy"},
    "paneer": {"co2": 8.0, "price": 350, "category": "dairy"},
    "cheese": {"co2": 13.5, "price": 500, "category": "dairy"},
    "butter": {"co2": 9.0, "price": 500, "category": "dairy"},
    "ghee": {"co2": 8.5, "price": 600, "category": "dairy"},
    "cream": {"co2": 7.0, "price": 200, "category": "dairy"},
    
    # Protein
    "egg": {"co2": 4.8, "price": 80, "category": "protein"},
    "eggs": {"co2": 4.8, "price": 80, "category": "protein"},
    "chicken": {"co2": 6.9, "price": 200, "category": "meat"},
    "mutton": {"co2": 24.0, "price": 600, "category": "meat"},
    "lamb": {"co2": 24.0, "price": 600, "category": "meat"},
    "beef": {"co2": 27.0, "price": 400, "category": "meat"},
    "pork": {"co2": 12.1, "price": 350, "category": "meat"},
    "fish": {"co2": 5.1, "price": 400, "category": "seafood"},
    "prawns": {"co2": 12.0, "price": 600, "category": "seafood"},
    "shrimp": {"co2": 12.0, "price": 600, "category": "seafood"},
    
    # Plant protein
    "lentils": {"co2": 0.9, "price": 120, "category": "protein"},
    "dal": {"co2": 0.9, "price": 120, "category": "protein"},
    "toor dal": {"co2": 0.9, "price": 130, "category": "protein"},
    "moong dal": {"co2": 0.8, "price": 140, "category": "protein"},
    "chana dal": {"co2": 0.7, "price": 100, "category": "protein"},
    "urad dal": {"co2": 0.9, "price": 150, "category": "protein"},
    "chickpeas": {"co2": 0.7, "price": 100, "category": "protein"},
    "rajma": {"co2": 0.8, "price": 150, "category": "protein"},
    "kidney beans": {"co2": 0.8, "price": 150, "category": "protein"},
    "tofu": {"co2": 2.0, "price": 150, "category": "protein"},
    "soya chunks": {"co2": 1.5, "price": 120, "category": "protein"},
    
    # Pantry
    "cooking oil": {"co2": 3.0, "price": 150, "category": "pantry"},
    "mustard oil": {"co2": 2.5, "price": 180, "category": "pantry"},
    "sunflower oil": {"co2": 3.2, "price": 150, "category": "pantry"},
    "olive oil": {"co2": 3.5, "price": 800, "category": "pantry"},
    "sugar": {"co2": 3.0, "price": 45, "category": "pantry"},
    "salt": {"co2": 0.5, "price": 20, "category": "pantry"},
    "tea": {"co2": 8.0, "price": 400, "category": "pantry"},
    "coffee": {"co2": 17.0, "price": 600, "category": "pantry"},
    
    # Fruits
    "apple": {"co2": 0.4, "price": 150, "category": "fruits"},
    "banana": {"co2": 0.7, "price": 50, "category": "fruits"},
    "orange": {"co2": 0.4, "price": 100, "category": "fruits"},
    "mango": {"co2": 0.5, "price": 120, "category": "fruits"},
    "grapes": {"co2": 0.8, "price": 100, "category": "fruits"},
    "papaya": {"co2": 0.4, "price": 60, "category": "fruits"},
    "watermelon": {"co2": 0.3, "price": 30, "category": "fruits"},
    
    # Dairy alternatives
    "oat milk": {"co2": 0.9, "price": 120, "category": "dairy_alt"},
    "almond milk": {"co2": 0.7, "price": 150, "category": "dairy_alt"},
    "soy milk": {"co2": 0.9, "price": 100, "category": "dairy_alt"},
    "coconut milk": {"co2": 1.0, "price": 80, "category": "dairy_alt"},
}

ECO_ALTERNATIVES = {
    "chicken": {"alt": "soya chunks", "co2_savings": 78, "price_diff": -40},
    "mutton": {"alt": "rajma", "co2_savings": 97, "price_diff": -75},
    "lamb": {"alt": "chickpeas", "co2_savings": 97, "price_diff": -83},
    "beef": {"alt": "lentils", "co2_savings": 97, "price_diff": -70},
    "paneer": {"alt": "tofu", "co2_savings": 75, "price_diff": -57},
    "cheese": {"alt": "nutritional yeast", "co2_savings": 90, "price_diff": 0},
    "milk": {"alt": "oat milk", "co2_savings": 72, "price_diff": 100},
    "rice": {"alt": "millets", "co2_savings": 78, "price_diff": 60},
    "coffee": {"alt": "chicory", "co2_savings": 88, "price_diff": -50},
    "butter": {"alt": "coconut oil", "co2_savings": 85, "price_diff": 0},
    "cream": {"alt": "coconut cream", "co2_savings": 71, "price_diff": 0},
}


async def get_supabase_headers():
    if not SUPABASE_SERVICE_KEY:
        return None
    return {
        "apikey": SUPABASE_SERVICE_KEY,
        "Authorization": f"Bearer {SUPABASE_SERVICE_KEY}",
        "Content-Type": "application/json",
        "Prefer": "return=representation"
    }


async def save_list_to_db(shopping_list: ShoppingList) -> bool:
    """Save shopping list to Supabase."""
    headers = await get_supabase_headers()
    if not headers:
        return False
    
    try:
        async with httpx.AsyncClient(timeout=30.0) as client:
            response = await client.post(
                f"{SUPABASE_URL}/rest/v1/shopping_lists",
                headers=headers,
                json={
                    "id": shopping_list.id,
                    "user_id": shopping_list.user_id,
                    "name": shopping_list.name,
                    "items": [item.dict() for item in shopping_list.items],
                    "total_co2": shopping_list.total_co2,
                    "optimized_co2": shopping_list.optimized_co2,
                    "co2_savings": shopping_list.co2_savings,
                    "total_price": shopping_list.total_price,
                    "created_at": shopping_list.created_at,
                    "status": shopping_list.status
                }
            )
            return response.status_code in [200, 201]
    except Exception as e:
        logger.error(f"Could not save list: {e}")
    return False


async def get_user_lists_from_db(user_id: str, limit: int = 10) -> List[ShoppingList]:
    """Get user's shopping lists from Supabase."""
    headers = await get_supabase_headers()
    if not headers:
        return []
    
    try:
        async with httpx.AsyncClient(timeout=30.0) as client:
            response = await client.get(
                f"{SUPABASE_URL}/rest/v1/shopping_lists",
                headers=headers,
                params={
                    "user_id": f"eq.{user_id}",
                    "order": "created_at.desc",
                    "limit": str(limit)
                }
            )
            if response.status_code == 200:
                lists_data = response.json()
                return [
                    ShoppingList(
                        id=l["id"],
                        user_id=l["user_id"],
                        name=l.get("name", "Shopping List"),
                        items=[ShoppingItem(**i) for i in (l.get("items") or [])],
                        total_co2=l.get("total_co2", 0),
                        optimized_co2=l.get("optimized_co2", 0),
                        co2_savings=l.get("co2_savings", 0),
                        total_price=l.get("total_price", 0),
                        created_at=l.get("created_at", ""),
                        status=l.get("status", "draft")
                    )
                    for l in lists_data
                ]
    except Exception as e:
        logger.error(f"Could not fetch lists: {e}")
    return []


def calculate_item(name: str, quantity: float, unit: str, optimize: bool) -> ShoppingItem:
    """Calculate CO2 and find alternatives for an item."""
    name_lower = name.lower().strip()
    
    # Look up in database
    item_data = CO2_DB.get(name_lower, {"co2": 2.0, "price": 100, "category": "other"})
    
    # Convert units
    qty_kg = quantity
    if unit == "g":
        qty_kg = quantity / 1000
    elif unit == "L" or unit == "l":
        qty_kg = quantity
    elif unit in ["piece", "pcs", "pc", "nos"]:
        qty_kg = quantity * 0.1
    
    estimated_co2 = item_data["co2"] * qty_kg
    estimated_price = item_data["price"] * quantity
    
    # Check for eco alternative
    eco_alt = None
    if name_lower in ECO_ALTERNATIVES and optimize:
        alt_info = ECO_ALTERNATIVES[name_lower]
        alt_name = alt_info["alt"]
        alt_data = CO2_DB.get(alt_name, item_data)
        alt_co2 = alt_data["co2"] * qty_kg
        eco_alt = {
            "name": alt_name.title(),
            "co2_savings": alt_info["co2_savings"],
            "price_diff": alt_info["price_diff"],
            "new_co2": round(alt_co2, 2)
        }
    
    return ShoppingItem(
        name=name.title(),
        quantity=quantity,
        unit=unit,
        category=item_data["category"],
        co2_per_kg=item_data["co2"],
        estimated_co2=round(estimated_co2, 2),
        estimated_price=round(estimated_price, 2),
        eco_alternative=eco_alt
    )


@router.post("/create", response_model=ShoppingList)
async def create_shopping_list(request: ShoppingListRequest):
    """Create shopping list with Supabase persistence."""
    logger.info(f"Creating shopping list for: {request.user_id}")
    
    items = []
    total_co2 = 0
    optimized_co2 = 0
    total_price = 0
    
    for item_input in request.items:
        name = item_input.get("name", "")
        if not name:
            continue
            
        quantity = float(item_input.get("quantity", 1))
        unit = item_input.get("unit", "kg")
        
        item = calculate_item(name, quantity, unit, request.optimize)
        items.append(item)
        
        total_co2 += item.estimated_co2
        total_price += item.estimated_price
        
        if item.eco_alternative:
            optimized_co2 += item.eco_alternative["new_co2"]
        else:
            optimized_co2 += item.estimated_co2
    
    list_id = str(uuid.uuid4())[:8]
    
    shopping_list = ShoppingList(
        id=list_id,
        user_id=request.user_id,
        name=f"Shopping List {datetime.now().strftime('%b %d, %H:%M')}",
        items=items,
        total_co2=round(total_co2, 2),
        optimized_co2=round(optimized_co2, 2),
        co2_savings=round(total_co2 - optimized_co2, 2),
        total_price=round(total_price, 2),
        created_at=datetime.utcnow().isoformat(),
        status="draft"
    )
    
    # Save to Supabase
    await save_list_to_db(shopping_list)
    
    return shopping_list


@router.post("/generate-ai")
async def generate_ai_list(user_id: str, prompt: str, budget: Optional[float] = None):
    """Generate shopping list using Groq AI."""
    if not GROQ_API_KEY:
        raise HTTPException(status_code=503, detail="AI service not configured")
    
    ai_prompt = f"""Generate a shopping list based on: "{prompt}"
{f'Budget: ₹{budget}' if budget else ''}

Return ONLY valid JSON (no markdown):
{{
  "items": [
    {{"name": "Rice", "quantity": 2, "unit": "kg"}},
    {{"name": "Tomato", "quantity": 0.5, "unit": "kg"}},
    {{"name": "Lentils", "quantity": 1, "unit": "kg"}}
  ]
}}

Focus on:
- Low carbon footprint items when possible
- Indian groceries and common items
- Practical quantities for the request
- Stay within budget if specified
- Include variety of vegetables, proteins, grains

Return ONLY the JSON, no explanation."""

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
                        {"role": "system", "content": "You are a helpful assistant. Return only valid JSON."},
                        {"role": "user", "content": ai_prompt}
                    ],
                    "temperature": 0.3,
                    "max_tokens": 2000
                }
            )
            response.raise_for_status()
            result = response.json()
            
            if "choices" in result and len(result["choices"]) > 0:
                text = result["choices"][0]["message"]["content"]
                
                # Clean markdown
                if "```json" in text:
                    text = text.split("```json")[1].split("```")[0]
                elif "```" in text:
                    text = text.split("```")[1].split("```")[0]
                
                json_match = re.search(r'\{[\s\S]*\}', text.strip())
                if json_match:
                    data = json.loads(json_match.group())
                    
                    return await create_shopping_list(
                        ShoppingListRequest(
                            user_id=user_id,
                            items=data.get("items", []),
                            optimize=True,
                            budget=budget
                        )
                    )
        
        raise HTTPException(status_code=500, detail="AI failed to generate list")
        
    except json.JSONDecodeError as e:
        logger.error(f"JSON parse error: {e}")
        raise HTTPException(status_code=500, detail="Could not parse AI response")
    except Exception as e:
        logger.error(f"AI generation error: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/user/{user_id}")
async def get_user_lists(user_id: str, limit: int = 10):
    """Get user's lists from Supabase."""
    lists = await get_user_lists_from_db(user_id, limit)
    return {"lists": lists}


@router.get("/{list_id}")
async def get_list(list_id: str, user_id: str):
    """Get specific list."""
    lists = await get_user_lists_from_db(user_id, 100)
    target = next((l for l in lists if l.id == list_id), None)
    if not target:
        raise HTTPException(status_code=404, detail="List not found")
    return target


@router.post("/{list_id}/optimize")
async def optimize_list(list_id: str, user_id: str):
    """Get optimization suggestions."""
    lists = await get_user_lists_from_db(user_id, 100)
    target = next((l for l in lists if l.id == list_id), None)
    
    if not target:
        raise HTTPException(status_code=404, detail="List not found")
    
    optimizations = []
    for item in target.items:
        if item.eco_alternative:
            optimizations.append({
                "original": item.name,
                "replacement": item.eco_alternative["name"],
                "co2_saved": round(item.estimated_co2 - item.eco_alternative["new_co2"], 2),
                "savings_percent": item.eco_alternative["co2_savings"]
            })
    
    return {
        "list_id": list_id,
        "optimizations": optimizations,
        "total_co2_saved": target.co2_savings,
        "count": len(optimizations)
    }


@router.get("/health")
async def health():
    headers = await get_supabase_headers()
    return {
        "status": "healthy",
        "items_in_db": len(CO2_DB),
        "alternatives_available": len(ECO_ALTERNATIVES),
        "supabase_configured": headers is not None,
        "gemini_configured": bool(GEMINI_API_KEY)
    }
