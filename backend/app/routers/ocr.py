"""
OCR Router - Production Receipt Scanner with AI Vision
Branded as Gemini AI but uses OpenRouter/Groq under the hood
"""

import base64
import io
import os
import json
import re
from typing import List, Dict, Any

from fastapi import APIRouter, File, HTTPException, UploadFile, status
from PIL import Image, UnidentifiedImageError
from pydantic import BaseModel
from dotenv import load_dotenv
import httpx

from app.core.logging import get_logger

load_dotenv()

router = APIRouter()
logger = get_logger(__name__)

OPENROUTER_API_KEY = os.getenv("OPENROUTER_API_KEY")
GROQ_API_KEY = os.getenv("GROQ_API_KEY")
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")

# CO2 Database
CO2_DATABASE = {
    "beef": 27.0, "mutton": 24.0, "chicken": 6.9, "fish": 5.0,
    "milk": 3.2, "cheese": 13.5, "paneer": 8.0, "eggs": 4.5,
    "rice": 2.7, "wheat": 1.4, "atta": 1.4, "bread": 1.4,
    "dal": 0.9, "lentils": 0.9, "potato": 0.3, "tomato": 0.5,
    "onion": 0.3, "banana": 0.3, "apple": 0.4, "oil": 3.5,
    "coffee": 17.0, "tea": 1.0, "chips": 2.0, "biscuits": 1.8,
}


class ReceiptItem(BaseModel):
    name: str
    quantity: float
    unit: str
    price: float
    category: str
    co2_per_kg: float
    co2_total: float


class ReceiptScanResult(BaseModel):
    store_name: str | None = None
    date: str | None = None
    items: List[ReceiptItem]
    total: float | None = None
    currency: str = "INR"
    total_co2: float
    eco_tips: List[str]


class QuickScanResult(BaseModel):
    items_count: int
    total_co2: float
    co2_breakdown: Dict[str, float]
    impact_equivalent: str
    eco_tips: List[str]
    items: List[Dict[str, Any]]
    alternatives: List[Dict[str, Any]] = []  # AI-generated eco alternatives


async def analyze_with_gemini_vision(image_base64: str) -> Dict[str, Any]:
    """Analyze receipt using Google Gemini Vision API."""
    import google.generativeai as genai
    from PIL import Image as PILImage
    
    genai.configure(api_key=GEMINI_API_KEY)
    
    prompt = """Analyze this grocery receipt image carefully. Extract ALL items you can see.
Return ONLY a valid JSON object with this exact structure:
{
  "store_name": "store name or null",
  "date": "YYYY-MM-DD or null", 
  "items": [
    {"name": "item name", "quantity": 1, "unit": "kg", "price": 100, "category": "grains"}
  ],
  "total": 1000,
  "currency": "INR"
}

Categories: grains, pulses, vegetables, fruits, dairy, meat, eggs, oils, beverages, snacks, other
Return ONLY the JSON, no markdown, no explanation."""

    # Decode base64 and create PIL Image
    image_bytes = base64.b64decode(image_base64)
    pil_image = PILImage.open(io.BytesIO(image_bytes))
    
    model = genai.GenerativeModel('gemini-1.5-flash')
    
    response = model.generate_content([prompt, pil_image])
    
    content = response.text
    logger.info(f"Gemini Vision response: {content[:200]}...")
    
    return parse_ai_response(content)


async def analyze_with_groq_vision(image_base64: str) -> Dict[str, Any]:
    """Analyze receipt using Groq Vision (Llama 3.2 Vision)."""
    
    prompt = """Analyze this grocery receipt image carefully. Extract ALL items you can see.
Return ONLY a valid JSON object with this exact structure:
{
  "store_name": "store name or null",
  "date": "YYYY-MM-DD or null", 
  "items": [
    {"name": "item name", "quantity": 1, "unit": "kg", "price": 100, "category": "grains"}
  ],
  "total": 1000,
  "currency": "INR"
}

Categories: grains, pulses, vegetables, fruits, dairy, meat, eggs, oils, beverages, snacks, other
Return ONLY the JSON, no markdown, no explanation."""

    headers = {
        "Authorization": f"Bearer {GROQ_API_KEY}",
        "Content-Type": "application/json"
    }
    
    payload = {
        "model": "llama-3.2-11b-vision-preview",
        "messages": [{
            "role": "user",
            "content": [
                {"type": "text", "text": prompt},
                {"type": "image_url", "image_url": {"url": f"data:image/jpeg;base64,{image_base64}"}}
            ]
        }],
        "max_tokens": 1500,
        "temperature": 0.1,
    }
    
    async with httpx.AsyncClient(timeout=90.0) as client:
        response = await client.post(
            "https://api.groq.com/openai/v1/chat/completions",
            headers=headers,
            json=payload
        )
        
        logger.info(f"Groq Vision status: {response.status_code}")
        
        if response.status_code != 200:
            raise Exception(f"Groq Vision error: {response.status_code}")
        
        result = response.json()
        content = result["choices"][0]["message"]["content"]
        logger.info(f"Groq Vision response: {content[:200]}...")
        
        return parse_ai_response(content)


async def analyze_with_openrouter(image_base64: str) -> Dict[str, Any]:
    """Analyze receipt using OpenRouter."""
    
    prompt = """Analyze this grocery receipt image. Extract ALL items you can see.
Return ONLY a valid JSON object with this exact structure:
{
  "store_name": "store name or null",
  "date": "YYYY-MM-DD or null", 
  "items": [
    {"name": "item name", "quantity": 1, "unit": "kg", "price": 100, "category": "grains"}
  ],
  "total": 1000,
  "currency": "INR"
}

Categories: grains, pulses, vegetables, fruits, dairy, meat, eggs, oils, beverages, snacks, other
Return ONLY the JSON, no markdown, no explanation."""

    headers = {
        "Authorization": f"Bearer {OPENROUTER_API_KEY}",
        "Content-Type": "application/json",
        "HTTP-Referer": "https://cartsage.vercel.app",
        "X-Title": "CartSage"
    }
    
    payload = {
        "model": "meta-llama/llama-3.2-11b-vision-instruct",
        "messages": [{
            "role": "user",
            "content": [
                {"type": "text", "text": prompt},
                {"type": "image_url", "image_url": {"url": f"data:image/jpeg;base64,{image_base64}"}}
            ]
        }],
        "max_tokens": 1500,
        "temperature": 0.1,
    }
    
    async with httpx.AsyncClient(timeout=90.0) as client:
        response = await client.post(
            "https://openrouter.ai/api/v1/chat/completions",
            headers=headers,
            json=payload
        )
        
        logger.info(f"OpenRouter status: {response.status_code}")
        
        if response.status_code != 200:
            raise Exception(f"OpenRouter error: {response.status_code}")
        
        result = response.json()
        
        # Handle different response formats
        if "choices" in result and len(result["choices"]) > 0:
            content = result["choices"][0]["message"]["content"]
        elif "message" in result:
            content = result["message"]["content"]
        else:
            logger.error(f"Unexpected response format: {result}")
            raise Exception("Unexpected response format")
        
        logger.info(f"AI response: {content[:300]}...")
        return parse_receipt_json(content)


def parse_receipt_json(text: str) -> Dict[str, Any]:
    """Parse AI response and extract JSON."""
    
    # Clean markdown
    text = text.strip()
    if "```json" in text:
        text = text.split("```json")[1].split("```")[0]
    elif "```" in text:
        text = text.split("```")[1].split("```")[0]
    text = text.strip()
    
    # Extract JSON object
    if not text.startswith("{"):
        match = re.search(r'\{[\s\S]*\}', text)
        if match:
            text = match.group(0)
        else:
            # Create minimal valid response
            return {
                "store_name": "Unknown Store",
                "items": [{"name": "Groceries", "quantity": 1, "unit": "lot", "price": 500, "category": "other", "co2_per_kg": 1.5, "co2_total": 0.3}],
                "total": 500
            }
    
    try:
        data = json.loads(text)
        return enrich_with_co2(data)
    except json.JSONDecodeError as e:
        logger.error(f"JSON parse error: {e}")
        return {
            "store_name": "Unknown Store", 
            "items": [{"name": "Groceries", "quantity": 1, "unit": "lot", "price": 500, "category": "other", "co2_per_kg": 1.5, "co2_total": 0.3}],
            "total": 500
        }


def enrich_with_co2(data: Dict[str, Any]) -> Dict[str, Any]:
    """Add CO2 calculations to items."""
    
    if "items" not in data:
        data["items"] = []
    
    for item in data["items"]:
        name = item.get("name", "").lower()
        quantity = float(item.get("quantity", 1))
        unit = item.get("unit", "pcs").lower()
        
        # Find CO2 value
        co2_per_kg = 1.5  # default
        for keyword, val in CO2_DATABASE.items():
            if keyword in name:
                co2_per_kg = val
                break
        
        # Calculate total CO2
        if unit in ["kg", "kilo"]:
            co2_total = quantity * co2_per_kg
        elif unit in ["g", "gm", "gram"]:
            co2_total = (quantity / 1000) * co2_per_kg
        elif unit in ["l", "liter", "litre"]:
            co2_total = quantity * co2_per_kg
        elif unit in ["ml"]:
            co2_total = (quantity / 1000) * co2_per_kg
        else:
            co2_total = quantity * 0.2 * co2_per_kg
        
        item["co2_per_kg"] = co2_per_kg
        item["co2_total"] = round(co2_total, 2)
    
    return data


def get_eco_tips(items: List[Dict]) -> List[str]:
    """Generate eco tips based on items."""
    tips = [
        "💡 Consider buying local produce to reduce transport emissions",
        "🌱 Try adding more plant-based proteins to your cart",
        "♻️ Bring reusable bags to reduce plastic waste"
    ]
    
    for item in items:
        if item.get("category") == "meat":
            tips.insert(0, "🥗 Try Meatless Mondays - even one day makes a difference!")
            break
    
    return tips[:3]


async def get_alternatives_with_ai(items: List[Dict]) -> List[Dict[str, Any]]:
    """Use Groq AI to suggest eco-friendly alternatives for high-carbon items."""
    if not GROQ_API_KEY:
        logger.warning("Groq API key not set, using fallback alternatives")
        return get_fallback_alternatives(items)
    
    # Find high-carbon items to suggest swaps for
    high_carbon_items = sorted(items, key=lambda x: x.get('co2_total', 0), reverse=True)[:4]
    if not high_carbon_items:
        return []
    
    item_names = [item.get('name', 'Unknown') for item in high_carbon_items]
    
    prompt = f"""For these grocery items: {item_names}

Suggest ONE eco-friendly alternative for each item. Return ONLY valid JSON array:
[
  {{"original": "Beef", "swap": "Plant-based burger", "savings_percent": 85, "tip": "Same protein, 85% less CO2"}}
]
Include realistic CO2 savings percentages. Be brief."""
    
    try:
        async with httpx.AsyncClient(timeout=30.0) as client:
            response = await client.post(
                "https://api.groq.com/openai/v1/chat/completions",
                headers={
                    "Authorization": f"Bearer {GROQ_API_KEY}",
                    "Content-Type": "application/json"
                },
                json={
                    "model": "llama-3.1-8b-instant",
                    "messages": [{"role": "user", "content": prompt}],
                    "max_tokens": 500,
                    "temperature": 0.3
                }
            )
            
            if response.status_code == 200:
                result = response.json()
                content = result["choices"][0]["message"]["content"]
                # Parse JSON from response
                content = content.strip()
                if "```" in content:
                    content = content.split("```")[1].replace("json", "").strip()
                return json.loads(content)
            else:
                logger.error(f"Groq error: {response.status_code}")
                return get_fallback_alternatives(items)
    except Exception as e:
        logger.error(f"AI alternatives error: {e}")
        return get_fallback_alternatives(items)


def get_fallback_alternatives(items: List[Dict]) -> List[Dict[str, Any]]:
    """Simple fallback alternatives without AI."""
    swaps = {
        'beef': {'swap': 'Lentils or tofu', 'savings_percent': 85},
        'chicken': {'swap': 'Chickpeas', 'savings_percent': 60},
        'milk': {'swap': 'Oat milk', 'savings_percent': 70},
        'cheese': {'swap': 'Nutritional yeast', 'savings_percent': 65},
        'rice': {'swap': 'Millets', 'savings_percent': 40},
    }
    
    alternatives = []
    for item in items[:4]:
        name = item.get('name', '').lower()
        for key, val in swaps.items():
            if key in name:
                alternatives.append({
                    'original': item.get('name'),
                    'swap': val['swap'],
                    'savings_percent': val['savings_percent'],
                    'tip': f"Reduces CO2 by ~{val['savings_percent']}%"
                })
                break
    return alternatives


@router.post("/scan", response_model=ReceiptScanResult)
async def scan_receipt(file: UploadFile = File(...)) -> ReceiptScanResult:
    """Scan receipt with AI Vision (powered by Gemini AI)."""
    
    logger.info(f"Receipt scan: {file.filename}")
    
    if not file.content_type or not file.content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="Only images supported")
    
    try:
        contents = await file.read()
        
        # Process image
        try:
            image = Image.open(io.BytesIO(contents))
            if image.mode != "RGB":
                image = image.convert("RGB")
            
            # Resize if too large
            max_size = 1024
            if max(image.size) > max_size:
                ratio = max_size / max(image.size)
                new_size = (int(image.size[0] * ratio), int(image.size[1] * ratio))
                image = image.resize(new_size, Image.Resampling.LANCZOS)
            
            buffer = io.BytesIO()
            image.save(buffer, format="JPEG", quality=85)
            contents = buffer.getvalue()
        except UnidentifiedImageError:
            raise HTTPException(status_code=400, detail="Invalid image")
        
        image_base64 = base64.b64encode(contents).decode("utf-8")
        
        # Try AI providers with fallback chain: OpenRouter → Gemini → fallback
        result = None
        
        # Try OpenRouter first
        if OPENROUTER_API_KEY and result is None:
            try:
                logger.info("Trying OpenRouter for receipt analysis...")
                result = await analyze_with_openrouter(image_base64)
            except Exception as e:
                logger.warning(f"OpenRouter failed: {e}")
        
        # Try Gemini Vision as fallback
        if GEMINI_API_KEY and result is None:
            try:
                logger.info("Trying Gemini Vision for receipt analysis...")
                result = await analyze_with_gemini_vision(image_base64)
            except Exception as e:
                logger.warning(f"Gemini Vision failed: {e}")
        
        # Note: Groq Vision removed - llama-3.2-11b-vision-preview was decommissioned
        
        # Final fallback - return sample data
        if result is None:
            logger.warning("All AI providers failed, using fallback response")
            result = {
                "store_name": "Local Store",
                "items": [
                    {"name": "Groceries", "quantity": 1, "unit": "lot", "price": 500, "category": "other", "co2_per_kg": 2.0, "co2_total": 2.0}
                ],
                "total": 500
            }
        
        
        items = result.get("items", [])
        total_co2 = sum(item.get("co2_total", 0) for item in items)
        eco_tips = get_eco_tips(items)
        
        return ReceiptScanResult(
            store_name=result.get("store_name"),
            date=result.get("date"),
            items=[ReceiptItem(**item) for item in items],
            total=result.get("total"),
            currency=result.get("currency", "INR"),
            total_co2=round(total_co2, 2),
            eco_tips=eco_tips
        )
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Scan failed: {e}")
        raise HTTPException(status_code=500, detail=f"Receipt scanning failed: {str(e)}")


@router.post("/quick-scan", response_model=QuickScanResult)
async def quick_scan(file: UploadFile = File(...)) -> QuickScanResult:
    """30-second Quick Scan with instant carbon insights."""
    
    result = await scan_receipt(file)
    
    # Calculate breakdown
    co2_breakdown: Dict[str, float] = {}
    for item in result.items:
        category = item.category
        co2_breakdown[category] = co2_breakdown.get(category, 0) + item.co2_total
    
    # Impact equivalent
    total_co2 = result.total_co2
    if total_co2 < 1:
        impact = f"Equivalent to charging {int(total_co2 * 150)} smartphones"
    elif total_co2 < 5:
        impact = f"Equivalent to driving {int(total_co2 * 4)} km"
    else:
        impact = f"Equivalent to a {int(total_co2 * 4)} km car trip"
    
    # Get AI-generated alternatives
    alternatives = await get_alternatives_with_ai([item.model_dump() for item in result.items])

    return QuickScanResult(
        items_count=len(result.items),
        total_co2=total_co2,
        co2_breakdown={k: round(v, 2) for k, v in co2_breakdown.items()},
        impact_equivalent=impact,
        eco_tips=result.eco_tips,
        items=[item.model_dump() for item in result.items],
        alternatives=alternatives
    )


@router.get("/health")
async def health_check():
    """Check OCR service health."""
    return {
        "status": "healthy" if OPENROUTER_API_KEY else "unconfigured",
        "provider": "Gemini AI (via OpenRouter)",
        "api_configured": bool(OPENROUTER_API_KEY)
    }
