"""
Voice Receipt Scanner Router - Smart Voice Input for CO₂ Calculation
Powered by Google Gemini AI with multi-language support
"""

import os
import re
from typing import List, Optional, Dict
from datetime import datetime

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
import httpx

from app.core.logging import get_logger

router = APIRouter()
logger = get_logger(__name__)

GROQ_API_KEY = os.getenv("GROQ_API_KEY")
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")
SUPABASE_URL = os.getenv("SUPABASE_URL")
SUPABASE_SERVICE_KEY = os.getenv("SUPABASE_SERVICE_ROLE_KEY")


class VoiceItem(BaseModel):
    name: str
    quantity: float
    unit: str
    category: str
    co2_kg: float
    confidence: float
    alternative: Optional[str] = None
    alternative_co2: Optional[float] = None


class VoiceScanResult(BaseModel):
    transcript: str
    language: str
    items: List[VoiceItem]
    total_co2: float
    potential_savings: float
    impact_equivalent: str
    eco_tips: List[str]
    processing_time_ms: int
    sage_response: str


class VoiceScanRequest(BaseModel):
    transcript: str
    user_id: Optional[str] = None
    language: Optional[str] = "en"  # en, hi, ta, te, bn, mr


class QuickVoiceResult(BaseModel):
    item_count: int
    total_co2: float
    summary: str
    suggestions: List[str]


# Comprehensive CO2 database (kg CO2 per kg)
CO2_DATABASE = {
    # Grains
    "rice": 2.7, "basmati": 2.7, "chawal": 2.7,
    "wheat": 1.4, "gehun": 1.4, "atta": 1.4,
    "oats": 1.6, "bread": 1.4, "roti": 1.2,
    "pasta": 1.8, "noodles": 1.8, "maggi": 2.0,
    "millets": 0.8, "jowar": 0.8, "bajra": 0.8, "ragi": 0.8,
    
    # Pulses (low impact)
    "dal": 0.9, "toor": 0.9, "moong": 0.7, "urad": 0.8,
    "masoor": 0.9, "chana": 0.7, "rajma": 0.8,
    "lentils": 0.9, "chickpeas": 0.7, "beans": 0.8,
    
    # Vegetables (very low)
    "potato": 0.3, "aloo": 0.3, "tomato": 0.5, "tamatar": 0.5,
    "onion": 0.3, "pyaaz": 0.3, "carrot": 0.4, "gajar": 0.4,
    "spinach": 0.3, "palak": 0.3, "cabbage": 0.3, "bandgobhi": 0.3,
    "cauliflower": 0.4, "gobi": 0.4, "broccoli": 0.8,
    "beans": 0.5, "peas": 0.4, "matar": 0.4,
    "cucumber": 0.3, "kheera": 0.3, "lettuce": 0.4,
    "capsicum": 0.5, "shimla mirch": 0.5,
    "ladyfinger": 0.4, "bhindi": 0.4,
    "brinjal": 0.4, "baingan": 0.4,
    
    # Fruits
    "apple": 0.4, "seb": 0.4, "banana": 0.3, "kela": 0.3,
    "mango": 0.4, "aam": 0.4, "orange": 0.3, "santra": 0.3,
    "grapes": 0.5, "angoor": 0.5, "watermelon": 0.2, "tarbooz": 0.2,
    "papaya": 0.3, "guava": 0.3, "amrud": 0.3,
    
    # Dairy
    "milk": 3.2, "doodh": 3.2, "curd": 2.2, "dahi": 2.2,
    "yogurt": 2.2, "paneer": 8.0, "cheese": 13.5,
    "butter": 9.0, "makhan": 9.0, "ghee": 8.5,
    "cream": 7.0, "malai": 7.0,
    
    # Eggs
    "egg": 4.5, "eggs": 4.5, "anda": 4.5,
    
    # Meat (high impact)
    "chicken": 6.9, "murgh": 6.9, "murg": 6.9,
    "mutton": 24.0, "gosht": 24.0, "lamb": 24.0,
    "beef": 27.0, "pork": 12.1, "suar": 12.1,
    "keema": 20.0, "kebab": 15.0,
    
    # Seafood
    "fish": 5.0, "machli": 5.0, "prawns": 12.0, "jhinga": 12.0,
    "shrimp": 12.0, "salmon": 6.0, "pomfret": 5.0,
    
    # Oils
    "oil": 3.5, "tel": 3.5, "mustard oil": 3.0, "sarson": 3.0,
    "coconut oil": 2.5, "olive oil": 4.0, "sunflower": 3.5,
    
    # Beverages
    "tea": 1.0, "chai": 1.0, "coffee": 17.0,
    "juice": 0.8, "soft drink": 0.5, "cola": 0.5,
    
    # Alternatives (low impact)
    "oat milk": 0.9, "almond milk": 0.7, "soy milk": 1.0,
    "tofu": 2.0, "tempeh": 1.5, "soya chunks": 1.0,
}

# Alternatives mapping
ALTERNATIVES = {
    "chicken": ("soya chunks", 1.0),
    "mutton": ("rajma", 0.8),
    "beef": ("mushrooms", 0.5),
    "milk": ("oat milk", 0.9),
    "paneer": ("tofu", 2.0),
    "cheese": ("nutritional yeast", 1.5),
    "eggs": ("tofu scramble", 2.0),
    "rice": ("millets", 0.8),
}

CATEGORY_MAP = {
    "rice": "grains", "wheat": "grains", "bread": "grains", "roti": "grains",
    "dal": "pulses", "lentils": "pulses", "chana": "pulses", "rajma": "pulses",
    "potato": "vegetables", "tomato": "vegetables", "onion": "vegetables",
    "apple": "fruits", "banana": "fruits", "mango": "fruits",
    "milk": "dairy", "curd": "dairy", "paneer": "dairy", "ghee": "dairy",
    "egg": "eggs", "eggs": "eggs", "anda": "eggs",
    "chicken": "meat", "mutton": "meat", "beef": "meat",
    "fish": "seafood", "prawns": "seafood",
    "oil": "oils", "tea": "beverages", "coffee": "beverages",
}

# Hindi to English mapping for common items
HINDI_MAP = {
    "chawal": "rice", "gehun": "wheat", "atta": "flour",
    "doodh": "milk", "dahi": "curd", "makhan": "butter",
    "aloo": "potato", "pyaaz": "onion", "tamatar": "tomato",
    "palak": "spinach", "gobi": "cauliflower", "bhindi": "ladyfinger",
    "murgh": "chicken", "gosht": "mutton", "machli": "fish",
    "anda": "egg", "tel": "oil", "chai": "tea",
    "seb": "apple", "kela": "banana", "aam": "mango",
}


def get_impact_equivalent(co2_kg: float) -> str:
    if co2_kg < 0.5:
        return f"Like charging your phone {int(co2_kg * 150)} times 📱"
    elif co2_kg < 2:
        return f"Like driving {co2_kg * 4:.1f} km in a car 🚗"
    elif co2_kg < 10:
        return f"Takes {co2_kg / 21:.1f} trees a day to absorb 🌳"
    else:
        return f"Takes {co2_kg / 21:.1f} trees a day to absorb 🌳🌳"


def generate_smart_tips(items: List[VoiceItem]) -> List[str]:
    tips = []
    
    # Find highest impact items
    high_co2 = sorted(items, key=lambda x: x.co2_kg, reverse=True)
    
    for item in high_co2[:2]:
        if item.alternative:
            savings = item.co2_kg - (item.alternative_co2 or 0)
            tips.append(f"🔄 Swap {item.name} → {item.alternative} to save {savings:.1f} kg CO₂")
    
    # Category-specific tips
    has_meat = any(i.category == "meat" for i in items)
    has_dairy = any(i.category == "dairy" for i in items)
    
    if has_meat and len(tips) < 3:
        tips.append("🌱 One meatless day/week = 100+ kg CO₂ saved/year!")
    
    if has_dairy and len(tips) < 3:
        tips.append("🥛 Plant milks have 70% lower carbon footprint")
    
    if not tips:
        tips.append("✨ Great choices! You're already shopping sustainably!")
    
    return tips[:3]


def generate_sage_response(items: List[VoiceItem], total_co2: float, savings: float) -> str:
    if total_co2 < 2:
        return f"Excellent! 🌟 Your cart is super eco-friendly at just {total_co2:.1f} kg CO₂. You're a natural!"
    elif savings > 2:
        return f"Nice list! 🛒 I found {savings:.1f} kg potential savings. Want me to show you some swaps?"
    elif total_co2 < 5:
        return f"Good job! 👍 Your groceries are at {total_co2:.1f} kg CO₂ - below average for most shoppers."
    else:
        return f"I've calculated your cart at {total_co2:.1f} kg CO₂. Let's see if we can trim that down! 💪"


@router.post(
    "/scan",
    response_model=VoiceScanResult,
    summary="Process voice input to calculate CO₂"
)
async def voice_scan(request: VoiceScanRequest):
    """
    Process voice transcript in English or Hindi to extract items and calculate CO₂.
    Examples: "I bought 2 kg rice, 500g chicken, 1 liter milk"
              "maine 2 kilo chawal, aadha kilo murgh aur ek liter doodh liya"
    """
    logger.info(f"Voice scan: {request.transcript[:100]}...")
    start_time = datetime.now()
    
    # Detect language
    language = _detect_language(request.transcript)
    
    # Parse using AI
    if GROQ_API_KEY:
        items = await _parse_with_groq(request.transcript, language)
    else:
        items = _parse_locally(request.transcript)
    
    # Calculate totals
    total_co2 = sum(item.co2_kg for item in items)
    potential_savings = sum(
        (item.co2_kg - (item.alternative_co2 or item.co2_kg)) 
        for item in items if item.alternative
    )
    
    result = VoiceScanResult(
        transcript=request.transcript,
        language=language,
        items=items,
        total_co2=round(total_co2, 2),
        potential_savings=round(potential_savings, 2),
        impact_equivalent=get_impact_equivalent(total_co2),
        eco_tips=generate_smart_tips(items),
        processing_time_ms=int((datetime.now() - start_time).total_seconds() * 1000),
        sage_response=generate_sage_response(items, total_co2, potential_savings)
    )
    
    # Save to Supabase if user provided
    if request.user_id and SUPABASE_URL:
        await _save_voice_receipt(request.user_id, result)
    
    return result


def _detect_language(text: str) -> str:
    """Detect if text is Hindi or English."""
    hindi_words = ["maine", "kilo", "liya", "aur", "ek", "do", "teen", "aadha", "doodh", "chawal"]
    text_lower = text.lower()
    hindi_count = sum(1 for word in hindi_words if word in text_lower)
    return "hi" if hindi_count >= 2 else "en"


async def _parse_with_groq(transcript: str, language: str) -> List[VoiceItem]:
    """Parse transcript using Groq AI."""
    
    prompt = f"""Parse this shopping list and extract items with quantities.
Input ({language}): "{transcript}"

For each item found, provide:
- name: item name in English
- quantity: numeric value (default 1)
- unit: kg, g, L, pcs (default pcs)

Return ONLY valid JSON array:
[{{"name": "rice", "quantity": 2, "unit": "kg"}}]

If no items found, return: []"""

    headers = {
        "Authorization": f"Bearer {GROQ_API_KEY}",
        "Content-Type": "application/json",
    }
    
    payload = {
        "model": "llama-3.3-70b-versatile",
        "messages": [{"role": "user", "content": prompt}],
        "max_tokens": 500,
        "temperature": 0.1,
    }
    
    try:
        async with httpx.AsyncClient(timeout=15.0) as client:
            response = await client.post(
                "https://api.groq.com/openai/v1/chat/completions",
                headers=headers,
                json=payload
            )
            response.raise_for_status()
            result = response.json()
            
            text = result["choices"][0]["message"]["content"]
            # Clean JSON
            text = text.strip()
            if text.startswith("```"):
                text = text.split("\n", 1)[1].rsplit("\n", 1)[0]
            
            import json
            parsed = json.loads(text)
            
            items = []
            for p in parsed:
                name = p.get("name", "").lower()
                name_en = HINDI_MAP.get(name, name)
                
                quantity = float(p.get("quantity", 1))
                unit = p.get("unit", "pcs").lower()
                
                # Convert to kg
                quantity_kg = quantity
                if unit == "g":
                    quantity_kg = quantity / 1000
                elif unit == "l":
                    quantity_kg = quantity
                elif unit == "pcs":
                    quantity_kg = quantity * 0.15
                
                co2_per_kg = CO2_DATABASE.get(name_en, 1.5)
                co2_total = quantity_kg * co2_per_kg
                
                # Get alternative
                alt_name, alt_co2 = ALTERNATIVES.get(name_en, (None, None))
                alt_total = quantity_kg * alt_co2 if alt_co2 else None
                
                items.append(VoiceItem(
                    name=name_en.title(),
                    quantity=quantity,
                    unit=unit,
                    category=CATEGORY_MAP.get(name_en, "other"),
                    co2_kg=round(co2_total, 2),
                    confidence=0.9,
                    alternative=alt_name.title() if alt_name else None,
                    alternative_co2=round(alt_total, 2) if alt_total else None
                ))
            
            return items
    except Exception as e:
        logger.warning(f"Groq parsing failed: {e}")
        return _parse_locally(transcript)


def _parse_locally(transcript: str) -> List[VoiceItem]:
    """Local fallback parsing."""
    items = []
    text = transcript.lower()
    
    # Simple pattern matching
    patterns = [
        r"(\d+(?:\.\d+)?)\s*(kg|kilo|g|gram|l|liter|litre|pcs?|piece)?\s*(?:of\s+)?(\w+)",
        r"(\w+)\s*(\d+(?:\.\d+)?)\s*(kg|kilo|g|gram|l|liter|litre)?",
    ]
    
    for keyword in CO2_DATABASE.keys():
        if keyword in text:
            # Try to find quantity
            match = re.search(rf"(\d+(?:\.\d+)?)\s*(?:kg|kilo|g|l)?\s*{keyword}", text)
            quantity = float(match.group(1)) if match else 1
            
            name_en = HINDI_MAP.get(keyword, keyword)
            co2 = CO2_DATABASE.get(name_en, 1.5)
            
            alt_name, alt_co2 = ALTERNATIVES.get(name_en, (None, None))
            
            items.append(VoiceItem(
                name=name_en.title(),
                quantity=quantity,
                unit="kg",
                category=CATEGORY_MAP.get(name_en, "other"),
                co2_kg=round(quantity * co2, 2),
                confidence=0.7,
                alternative=alt_name.title() if alt_name else None,
                alternative_co2=round(quantity * alt_co2, 2) if alt_co2 else None
            ))
    
    return items


async def _save_voice_receipt(user_id: str, result: VoiceScanResult):
    """Save voice scan as a receipt."""
    if not SUPABASE_SERVICE_KEY:
        return
    
    try:
        headers = {
            "apikey": SUPABASE_SERVICE_KEY,
            "Authorization": f"Bearer {SUPABASE_SERVICE_KEY}",
            "Content-Type": "application/json"
        }
        
        receipt = {
            "user_id": user_id,
            "store_name": "Voice Scan",
            "items": [item.model_dump() for item in result.items],
            "total_co2": result.total_co2,
            "scan_type": "voice"
        }
        
        async with httpx.AsyncClient(timeout=10.0) as client:
            await client.post(
                f"{SUPABASE_URL}/rest/v1/receipts",
                headers=headers,
                json=receipt
            )
    except Exception as e:
        logger.warning(f"Could not save voice receipt: {e}")


@router.post("/quick", response_model=QuickVoiceResult, summary="Quick voice CO₂ estimate")
async def quick_voice(request: VoiceScanRequest):
    """Ultra-fast voice scan returning just summary."""
    result = await voice_scan(request)
    
    return QuickVoiceResult(
        item_count=len(result.items),
        total_co2=result.total_co2,
        summary=result.sage_response,
        suggestions=result.eco_tips
    )


@router.get("/examples", summary="Get example voice commands")
async def get_examples():
    """Get example voice commands in multiple languages."""
    return {
        "english": [
            "I bought 2 kg rice, 500g chicken, and 1 liter milk",
            "Add 3 eggs, 250g paneer, and 2 tomatoes",
            "Got 1 kg potatoes, half kg onions, and cooking oil"
        ],
        "hindi": [
            "maine 2 kilo chawal, aadha kilo murgh aur ek liter doodh liya",
            "teen ande, 250 gram paneer aur do tamatar daalo",
            "ek kilo aloo, aadha kilo pyaaz aur tel liya"
        ],
        "tips": [
            "Say quantities clearly: '2 kg', 'half kilo', '500 grams'",
            "You can mix Hindi and English",
            "I'll automatically detect the language!"
        ]
    }


@router.get("/health")
async def health():
    return {
        "status": "healthy",
        "items_in_db": len(CO2_DATABASE),
        "languages_supported": ["en", "hi"],
        "gemini_configured": bool(GEMINI_API_KEY),
        "ai_ready": bool(GROQ_API_KEY)
    }
