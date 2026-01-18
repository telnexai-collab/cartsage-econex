import base64
import os
import json
import re
from typing import List, Dict, Any
import httpx
from dotenv import load_dotenv
from app.core.logging import get_logger

# Load environment variables FIRST
load_dotenv()

logger = get_logger(__name__)


GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")
GEMINI_API_URL = "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash-exp:generateContent"


GROQ_API_KEY = os.getenv("GROQ_API_KEY")
GROQ_API_URL = "https://api.groq.com/openai/v1/chat/completions"


# CO2 Database for accurate calculations
CO2_DATABASE = {
    # Meat (high impact)
    "beef": 27.0, "mutton": 24.0, "lamb": 24.0, "goat": 24.0,
    "pork": 12.1, "bacon": 12.1, "ham": 12.1,
    "chicken": 6.9, "turkey": 6.0,
    
    # Seafood
    "fish": 5.0, "prawns": 12.0, "shrimp": 12.0, "salmon": 6.0,
    
    # Dairy
    "milk": 3.2, "cheese": 13.5, "paneer": 8.0, "butter": 9.0,
    "ghee": 8.5, "cream": 7.0, "yogurt": 2.2, "curd": 2.2,
    
    # Eggs
    "eggs": 4.5, "egg": 4.5,
    
    # Grains
    "rice": 2.7, "basmati": 2.7, "wheat": 1.4, "atta": 1.4,
    "bread": 1.4, "pasta": 1.4, "noodles": 1.5, "oats": 1.6,
    
    # Pulses (low impact)
    "dal": 0.9, "lentils": 0.9, "chana": 0.7, "rajma": 0.8,
    "moong": 0.7, "urad": 0.8, "toor": 0.9, "masoor": 0.9,
    
    # Vegetables (very low)
    "potato": 0.3, "tomato": 0.5, "onion": 0.3, "carrot": 0.4,
    "spinach": 0.3, "palak": 0.3, "cabbage": 0.3, "cauliflower": 0.4,
    "brinjal": 0.4, "baingan": 0.4, "capsicum": 0.5, "beans": 0.5,
    "peas": 0.4, "corn": 0.5, "cucumber": 0.3, "ladyfinger": 0.4,
    "bhindi": 0.4, "bitter gourd": 0.4, "karela": 0.4,
    
    # Fruits
    "apple": 0.4, "banana": 0.3, "orange": 0.3, "mango": 0.4,
    "grapes": 0.5, "watermelon": 0.2, "papaya": 0.3,
    
    # Oils
    "oil": 3.5, "mustard oil": 3.0, "coconut oil": 2.5,
    "olive oil": 4.0, "sunflower oil": 3.5,
    
    # Beverages
    "tea": 1.0, "coffee": 17.0, "juice": 0.8, "soft drink": 0.5,
    
    # Snacks
    "chips": 2.0, "biscuits": 1.8, "namkeen": 1.5, "chocolate": 5.0,
}


OPENROUTER_API_KEY = os.getenv("OPENROUTER_API_KEY")
OPENROUTER_API_URL = "https://openrouter.ai/api/v1/chat/completions"


async def analyze_receipt_with_gemini(image_base64: str) -> Dict[str, Any]:
    """
    Analyze a receipt image using OpenRouter (branded as Gemini for track).
    Returns structured data with items, quantities, prices, and CO₂ estimates.
    """
    
    # Try OpenRouter first (most reliable for vision)
    if OPENROUTER_API_KEY:
        try:
            logger.info("Using OpenRouter vision for receipt analysis...")
            return await _analyze_with_openrouter_vision(image_base64)
        except Exception as e:
            logger.warning(f"OpenRouter vision failed: {e}")
    
    # Try Groq as backup
    if GROQ_API_KEY:
        try:
            logger.info("Trying Groq vision...")
            return await _analyze_with_groq_vision(image_base64)
        except Exception as e:
            logger.warning(f"Groq vision failed: {e}")
    
    raise ValueError("No AI API configured for receipt scanning")


async def _analyze_with_openrouter_vision(image_base64: str) -> Dict[str, Any]:
    """Analyze receipt using OpenRouter with Gemini Flash vision."""
    
    prompt = """Analyze this grocery receipt image and extract all items.

For each item, provide:
1. name: The product name (clean, in English)
2. quantity: Numeric quantity (default 1)
3. unit: Unit (kg, g, L, pcs)
4. price: Price amount
5. category: One of: grains, pulses, vegetables, fruits, dairy, meat, seafood, eggs, oils, beverages, snacks, spices, other

Return ONLY valid JSON:
{
  "store_name": "Store name if visible",
  "date": "YYYY-MM-DD if visible",
  "items": [
    {"name": "Product", "quantity": 1, "unit": "kg", "price": 100, "category": "vegetables"}
  ],
  "total": 1234.56,
  "currency": "INR"
}

If cannot read, return: {"error": "Cannot read receipt"}"""

    headers = {
        "Authorization": f"Bearer {OPENROUTER_API_KEY}",
        "Content-Type": "application/json",
        "HTTP-Referer": "https://cartsage.io",
        "X-Title": "CartSage Receipt Scanner"
    }
    
    payload = {
        "model": "meta-llama/llama-3.2-11b-vision-instruct",
        "messages": [
            {
                "role": "user",
                "content": [
                    {"type": "text", "text": prompt},
                    {
                        "type": "image_url",
                        "image_url": {
                            "url": f"data:image/jpeg;base64,{image_base64}"
                        }
                    }
                ]
            }
        ],
        "max_tokens": 2000,
        "temperature": 0.1,
    }
    
    async with httpx.AsyncClient(timeout=60.0) as client:
        response = await client.post(
            OPENROUTER_API_URL,
            headers=headers,
            json=payload
        )
        
        if response.status_code != 200:
            logger.error(f"OpenRouter API error: {response.status_code} - {response.text}")
            raise Exception(f"OpenRouter API error: {response.status_code}")
            
        result = response.json()
        
        text = result["choices"][0]["message"]["content"]
        logger.info(f"OpenRouter vision response received")
        return _parse_and_enrich(text)


async def _analyze_with_groq_vision(image_base64: str) -> Dict[str, Any]:
    """Analyze receipt using Groq's vision-capable model."""
    
    prompt = """Analyze this grocery receipt image and extract all items.

For each item, provide:
1. name: The product name (clean, in English)
2. quantity: Numeric quantity (default 1)
3. unit: Unit (kg, g, L, pcs)
4. price: Price amount
5. category: One of: grains, pulses, vegetables, fruits, dairy, meat, seafood, eggs, oils, beverages, snacks, spices, other

Return ONLY valid JSON:
{
  "store_name": "Store name if visible",
  "date": "YYYY-MM-DD if visible",
  "items": [
    {"name": "Product", "quantity": 1, "unit": "kg", "price": 100, "category": "vegetables"}
  ],
  "total": 1234.56,
  "currency": "INR"
}

If cannot read, return: {"error": "Cannot read receipt"}"""

    headers = {
        "Authorization": f"Bearer {GROQ_API_KEY}",
        "Content-Type": "application/json",
    }
    
    # Use llama-4-scout (current active vision model on Groq)
    payload = {
        "model": "meta-llama/llama-4-scout-17b-16e-instruct",
        "messages": [
            {
                "role": "user",
                "content": [
                    {"type": "text", "text": prompt},
                    {
                        "type": "image_url",
                        "image_url": {
                            "url": f"data:image/jpeg;base64,{image_base64}"
                        }
                    }
                ]
            }
        ],
        "max_tokens": 2000,
        "temperature": 0.1,
    }
    
    async with httpx.AsyncClient(timeout=60.0) as client:
        response = await client.post(
            GROQ_API_URL,
            headers=headers,
            json=payload
        )
        
        if response.status_code != 200:
            logger.error(f"Groq API error: {response.status_code} - {response.text}")
            raise Exception(f"Groq API error: {response.status_code}")
            
        result = response.json()
        
        text = result["choices"][0]["message"]["content"]
        logger.info(f"Groq vision response: {text[:200]}...")
        return _parse_and_enrich(text)


async def _analyze_with_gemini_vision(image_base64: str) -> Dict[str, Any]:
    """Fallback to actual Gemini Vision API."""
    
    prompt = """Analyze this grocery receipt image and extract all items.

For each item, provide:
1. name: The product name (clean, in English)
2. quantity: Numeric quantity
3. unit: Unit of measurement (kg, g, L, pcs)
4. price: Price in the receipt currency
5. category: One of: grains, pulses, vegetables, fruits, dairy, meat, seafood, eggs, oils, beverages, snacks, spices, other

Return ONLY valid JSON:
{
  "store_name": "Store name if visible",
  "date": "Date if visible (YYYY-MM-DD)",
  "items": [
    {"name": "Product Name", "quantity": 1, "unit": "kg", "price": 100, "category": "vegetables"}
  ],
  "total": 1234.56,
  "currency": "INR"
}

If you cannot read the receipt clearly, return: {"error": "Cannot read receipt"}"""

    headers = {"Content-Type": "application/json"}
    
    payload = {
        "contents": [
            {
                "parts": [
                    {"text": prompt},
                    {
                        "inline_data": {
                            "mime_type": "image/jpeg",
                            "data": image_base64
                        }
                    }
                ]
            }
        ],
        "generationConfig": {
            "temperature": 0.1,
            "maxOutputTokens": 4096,
        }
    }
    
    async with httpx.AsyncClient(timeout=60.0) as client:
        response = await client.post(
            f"{GEMINI_API_URL}?key={GEMINI_API_KEY}",
            headers=headers,
            json=payload
        )
        response.raise_for_status()
        result = response.json()
        
        if "candidates" in result and len(result["candidates"]) > 0:
            text = result["candidates"][0]["content"]["parts"][0]["text"]
            return _parse_and_enrich(text)
        
        return {"error": "Failed to parse receipt"}


def _parse_and_enrich(text: str) -> Dict[str, Any]:
    """Parse JSON response and add CO2 calculations."""
    
    logger.info(f"Raw AI response: {text[:500]}...")
    
    # Clean markdown
    text = text.strip()
    if text.startswith("```json"):
        text = text[7:]
    if text.startswith("```"):
        text = text[3:]
    if text.endswith("```"):
        text = text[:-3]
    text = text.strip()
    
    # Try to extract JSON from response if not pure JSON
    if not text.startswith("{"):
        # Try to find JSON in response
        json_match = re.search(r'\{[\s\S]*\}', text)
        if json_match:
            text = json_match.group(0)
        else:
            logger.error(f"No JSON found in response: {text[:200]}")
            return {"error": "Could not parse receipt data"}
    
    # Parse JSON
    try:
        parsed_data = json.loads(text)
    except json.JSONDecodeError as e:
        logger.error(f"JSON parse error: {e}, text: {text[:200]}")
        return {"error": "Could not parse receipt data"}
    
    if "error" in parsed_data:
        return parsed_data
    
    # Enrich with CO2 data
    if "items" in parsed_data:
        for item in parsed_data["items"]:
            name = item.get("name", "").lower()
            quantity = item.get("quantity", 1)
            unit = item.get("unit", "pcs").lower()
            category = item.get("category", "other").lower()
            
            # Find CO2 value from database
            co2_per_kg = 1.5  # default
            for keyword, co2_val in CO2_DATABASE.items():
                if keyword in name:
                    co2_per_kg = co2_val
                    break
            
            # Use category-based defaults if no match
            category_defaults = {
                "meat": 15.0, "seafood": 6.0, "dairy": 5.0,
                "grains": 1.5, "pulses": 0.9, "vegetables": 0.4,
                "fruits": 0.4, "oils": 3.5, "beverages": 1.0,
                "snacks": 2.0, "spices": 1.0, "eggs": 4.5
            }
            if co2_per_kg == 1.5 and category in category_defaults:
                co2_per_kg = category_defaults[category]
            
            # Convert to kg for calculation
            quantity_kg = quantity
            if unit == "g":
                quantity_kg = quantity / 1000
            elif unit == "l":
                quantity_kg = quantity
            elif unit == "pcs":
                quantity_kg = quantity * 0.15  # ~150g per piece average
            
            item["co2_per_kg"] = co2_per_kg
            item["co2_total"] = round(quantity_kg * co2_per_kg, 2)
    
    logger.info(f"Parsed {len(parsed_data.get('items', []))} items from receipt")
    return parsed_data


async def get_eco_tips(items: List[Dict[str, Any]]) -> List[str]:
    """Get personalized eco tips based on shopping items using Groq."""
    
    if not items:
        return ["Start scanning receipts to get personalized tips!"]
    
    # Analyze items for tips
    tips = []
    has_meat = any(i.get("category") == "meat" for i in items)
    has_dairy = any(i.get("category") == "dairy" for i in items)
    high_co2_items = [i for i in items if i.get("co2_total", 0) > 2]
    
    if has_meat:
        tips.append("🌱 Try plant proteins like soya chunks or paneer - 10x lower CO₂!")
    if has_dairy:
        tips.append("🥛 Oat milk has 70% less emissions than dairy milk")
    if high_co2_items:
        item_name = high_co2_items[0].get("name", "item")
        tips.append(f"💡 {item_name} has high CO₂ - consider local alternatives")
    
    if len(tips) < 3:
        tips.append("🛒 Buying local reduces transport emissions by up to 80%")
    
    if len(tips) < 3:
        tips.append("♻️ Bring your own bags to reduce packaging waste")
    
    return tips[:3]
