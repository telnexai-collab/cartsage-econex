"""
AI Meal Planner Router - Groq-Powered Eco-Friendly Meal Planning
Generates weekly meal plans optimized for lowest CO₂ with budget constraints
"""

import os
import json
import re
from typing import List, Optional
from datetime import datetime
from enum import Enum

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
import httpx

from app.core.logging import get_logger

router = APIRouter()
logger = get_logger(__name__)

GROQ_API_KEY = os.getenv("GROQ_API_KEY")
GROQ_API_URL = "https://api.groq.com/openai/v1/chat/completions"


class DietType(str, Enum):
    ANY = "any"
    VEGETARIAN = "vegetarian"
    VEGAN = "vegan"
    PESCATARIAN = "pescatarian"
    KETO = "keto"
    LOW_CARB = "low_carb"


class MealPlanRequest(BaseModel):
    budget: float  # Weekly budget in INR
    diet_type: DietType = DietType.ANY
    servings: int = 2  # Number of people
    exclude_ingredients: Optional[List[str]] = None
    cuisine_preference: Optional[str] = None  # Indian, Mediterranean, etc.
    optimize_for: str = "co2"  # co2, budget, or balanced


class Meal(BaseModel):
    name: str
    description: str
    ingredients: List[dict]  # {name, quantity, unit, co2_kg}
    total_co2: float
    estimated_cost: float
    prep_time: int  # minutes
    calories: int
    protein: float


class DayPlan(BaseModel):
    day: str
    breakfast: Meal
    lunch: Meal
    dinner: Meal
    snacks: Optional[Meal] = None
    day_total_co2: float
    day_total_cost: float


class MealPlanResponse(BaseModel):
    week_plan: List[DayPlan]
    total_weekly_co2: float
    total_weekly_cost: float
    co2_savings_vs_average: float
    shopping_list: List[dict]
    eco_tips: List[str]
    generated_at: str


# CO2 database for common ingredients (kg CO2 per kg of food)
CO2_DATABASE = {
    "rice": 2.7, "wheat": 1.4, "oats": 1.6, "bread": 1.4,
    "potato": 0.5, "tomato": 1.4, "onion": 0.4, "carrot": 0.4,
    "spinach": 0.5, "broccoli": 0.8, "cabbage": 0.4, "beans": 0.8,
    "lentils": 0.9, "chickpeas": 0.7, "tofu": 2.0, "paneer": 8.0,
    "milk": 3.2, "yogurt": 2.2, "cheese": 13.5, "butter": 9.0,
    "egg": 4.8, "chicken": 6.9, "fish": 5.1, "mutton": 24.0,
    "beef": 27.0, "pork": 12.1, "oil": 3.0, "sugar": 3.0,
    "apple": 0.4, "banana": 0.7, "mango": 0.5, "orange": 0.3,
}

PRICE_DATABASE = {
    "rice": 50, "wheat": 40, "oats": 150, "bread": 40,
    "potato": 30, "tomato": 40, "onion": 30, "carrot": 40,
    "spinach": 30, "broccoli": 80, "cabbage": 30, "beans": 100,
    "lentils": 120, "chickpeas": 100, "tofu": 150, "paneer": 350,
    "milk": 60, "yogurt": 80, "cheese": 500, "butter": 500,
    "egg": 80, "chicken": 200, "fish": 400, "mutton": 600,
    "beef": 450, "pork": 350, "oil": 150, "sugar": 45,
    "apple": 150, "banana": 50, "mango": 100, "orange": 80,
}


@router.post(
    "/generate",
    response_model=MealPlanResponse,
    summary="Generate AI-powered eco-friendly meal plan"
)
async def generate_meal_plan(request: MealPlanRequest):
    """
    Generate a personalized weekly meal plan using Groq AI.
    Optimizes for lowest carbon footprint while staying within budget.
    """
    logger.info(f"Generating meal plan: budget={request.budget}, diet={request.diet_type}")
    
    if not GROQ_API_KEY:
        raise HTTPException(status_code=503, detail="Groq API not configured")
    
    # Build prompt for Groq
    prompt = f"""You are an eco-conscious nutritionist and chef. Generate a detailed 7-day meal plan.

REQUIREMENTS:
- Weekly budget: ₹{request.budget} INR
- Diet type: {request.diet_type.value}
- Servings per meal: {request.servings} people
- Cuisine preference: {request.cuisine_preference or 'Indian home cooking'}
- Optimize for: {'lowest CO₂ emissions' if request.optimize_for == 'co2' else 'budget-friendly' if request.optimize_for == 'budget' else 'balanced CO₂ and cost'}
{f'- Exclude: {", ".join(request.exclude_ingredients)}' if request.exclude_ingredients else ''}

PRIORITIZE LOW CO₂ INGREDIENTS:
- Use more: lentils, beans, vegetables, local seasonal produce
- Use less: beef, lamb, cheese, imported foods
- Prefer plant proteins over animal proteins

OUTPUT FORMAT (JSON only, no markdown):
{{
  "week_plan": [
    {{
      "day": "Monday",
      "breakfast": {{
        "name": "meal name",
        "description": "brief description",
        "ingredients": [{{"name": "rice", "quantity": 100, "unit": "g", "co2_kg": 0.27}}],
        "total_co2": 0.5,
        "estimated_cost": 50,
        "prep_time": 15,
        "calories": 350,
        "protein": 12
      }},
      "lunch": {{ ... same structure ... }},
      "dinner": {{ ... same structure ... }},
      "day_total_co2": 2.5,
      "day_total_cost": 200
    }}
  ],
  "total_weekly_co2": 17.5,
  "total_weekly_cost": 1400,
  "shopping_list": [{{"item": "rice", "quantity": "2 kg", "estimated_cost": 100}}],
  "eco_tips": ["tip1", "tip2"]
}}

Generate a realistic, delicious, and eco-friendly meal plan. Return ONLY valid JSON."""

    try:
        headers = {
            "Authorization": f"Bearer {GROQ_API_KEY}",
            "Content-Type": "application/json"
        }
        
        async with httpx.AsyncClient(timeout=90.0) as client:
            response = await client.post(
                GROQ_API_URL,
                headers=headers,
                json={
                    "model": "llama-3.3-70b-versatile",
                    "messages": [
                        {"role": "system", "content": "You are an expert nutritionist. Always respond with valid JSON only, no markdown."},
                        {"role": "user", "content": prompt}
                    ],
                    "temperature": 0.7,
                    "max_tokens": 8000,
                }
            )
            response.raise_for_status()
            result = response.json()
            
            if "choices" in result and len(result["choices"]) > 0:
                text = result["choices"][0]["message"]["content"]
                
                # Clean markdown if present
                if "```json" in text:
                    text = text.split("```json")[1].split("```")[0]
                elif "```" in text:
                    text = text.split("```")[1].split("```")[0]
                
                # Find JSON in response
                json_match = re.search(r'\{[\s\S]*\}', text.strip())
                if json_match:
                    plan_data = json.loads(json_match.group())
                    
                    # Calculate savings vs average (avg Indian diet ~7kg CO2/week)
                    avg_weekly_co2 = 7.0 * request.servings
                    savings = max(0, avg_weekly_co2 - plan_data.get("total_weekly_co2", 0))
                    
                    return MealPlanResponse(
                        week_plan=[DayPlan(**day) for day in plan_data["week_plan"]],
                        total_weekly_co2=plan_data.get("total_weekly_co2", 0),
                        total_weekly_cost=plan_data.get("total_weekly_cost", 0),
                        co2_savings_vs_average=savings,
                        shopping_list=plan_data.get("shopping_list", []),
                        eco_tips=plan_data.get("eco_tips", []),
                        generated_at=datetime.utcnow().isoformat()
                    )
            
            raise HTTPException(status_code=500, detail="Failed to parse meal plan")
            
    except httpx.HTTPStatusError as e:
        logger.error(f"Groq API error: {e}")
        raise HTTPException(status_code=500, detail="AI service error")
    except json.JSONDecodeError as e:
        logger.error(f"JSON parse error: {e}")
        raise HTTPException(status_code=500, detail="Failed to parse AI response")


@router.get(
    "/quick-recipes",
    summary="Get quick low-CO₂ recipe suggestions"
)
async def get_quick_recipes(
    diet: DietType = DietType.ANY,
    max_time: int = 30,
    limit: int = 5
):
    """Get quick recipe ideas optimized for low carbon footprint."""
    
    recipes = [
        {
            "name": "Dal Tadka",
            "co2": 0.8,
            "time": 25,
            "diet": ["vegetarian", "vegan"],
            "description": "Protein-rich lentil curry with tempering",
            "ingredients": ["lentils", "onion", "tomato", "spices"]
        },
        {
            "name": "Vegetable Pulao",
            "co2": 1.2,
            "time": 30,
            "diet": ["vegetarian", "vegan"],
            "description": "Fragrant rice with seasonal vegetables",
            "ingredients": ["rice", "mixed vegetables", "spices"]
        },
        {
            "name": "Chana Masala",
            "co2": 0.7,
            "time": 20,
            "diet": ["vegetarian", "vegan"],
            "description": "Spiced chickpea curry",
            "ingredients": ["chickpeas", "onion", "tomato", "spices"]
        },
        {
            "name": "Palak Dal",
            "co2": 0.6,
            "time": 25,
            "diet": ["vegetarian", "vegan"],
            "description": "Spinach and lentil healthy curry",
            "ingredients": ["spinach", "lentils", "garlic", "spices"]
        },
        {
            "name": "Aloo Gobi",
            "co2": 0.5,
            "time": 20,
            "diet": ["vegetarian", "vegan"],
            "description": "Potato and cauliflower dry curry",
            "ingredients": ["potato", "cauliflower", "onion", "spices"]
        },
        {
            "name": "Egg Bhurji",
            "co2": 1.5,
            "time": 15,
            "diet": ["vegetarian"],
            "description": "Indian-style scrambled eggs",
            "ingredients": ["eggs", "onion", "tomato", "spices"]
        },
        {
            "name": "Fish Curry",
            "co2": 2.0,
            "time": 30,
            "diet": ["pescatarian"],
            "description": "Light coconut fish curry",
            "ingredients": ["fish", "coconut milk", "onion", "spices"]
        },
        {
            "name": "Chicken Curry",
            "co2": 3.5,
            "time": 30,
            "diet": ["any"],
            "description": "Classic Indian chicken curry",
            "ingredients": ["chicken", "onion", "tomato", "spices"]
        },
    ]
    
    # Filter by diet and time
    filtered = [
        r for r in recipes
        if r["time"] <= max_time and (diet == DietType.ANY or diet.value in r["diet"])
    ]
    
    # Sort by CO2 (lowest first)
    filtered.sort(key=lambda x: x["co2"])
    
    return {"recipes": filtered[:limit]}


@router.get("/health")
async def health_check():
    return {
        "status": "healthy",
        "gemini_configured": bool(GEMINI_API_KEY),
        "co2_database_items": len(CO2_DATABASE)
    }
