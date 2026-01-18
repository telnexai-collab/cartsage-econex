"""Test Gemini Vision API for receipt OCR."""
import os
import base64
import io
from dotenv import load_dotenv
import google.generativeai as genai
from PIL import Image

load_dotenv()

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")
print(f"Gemini API Key found: {bool(GEMINI_API_KEY)}")

if not GEMINI_API_KEY:
    print("❌ No Gemini API key found!")
    exit(1)

genai.configure(api_key=GEMINI_API_KEY)

# Test 1: Simple text to verify API works
print("\n=== Testing Gemini API (text only) ===")
model = genai.GenerativeModel('gemini-1.5-flash')
response = model.generate_content("Say hello in JSON format: {\"greeting\": \"hello\"}")
print(f"Response: {response.text}")
print("✅ Gemini API key is working!")

# Test 2: Vision with a minimal image
print("\n=== Testing Gemini Vision ===")

# Create a simple test image with PIL
img = Image.new('RGB', (200, 100), color='white')
from PIL import ImageDraw
draw = ImageDraw.Draw(img)
draw.text((10, 10), "Rice 1kg - Rs.145", fill='black')
draw.text((10, 30), "Milk 1L - Rs.62", fill='black')
draw.text((10, 50), "Chicken 500g - Rs.185", fill='black')
draw.text((10, 70), "Total: Rs.392", fill='black')

# Save to buffer
buffer = io.BytesIO()
img.save(buffer, format='JPEG')
buffer.seek(0)
test_image = Image.open(buffer)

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

try:
    response = model.generate_content([prompt, test_image])
    print(f"Response: {response.text[:500]}")
    print("✅ Gemini Vision is working!")
except Exception as e:
    print(f"❌ Gemini Vision Error: {e}")
