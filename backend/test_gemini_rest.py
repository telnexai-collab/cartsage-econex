"""Test Gemini Vision API (simple version)."""
import os
from dotenv import load_dotenv

load_dotenv()

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")
print(f"Gemini API Key: {GEMINI_API_KEY[:20]}..." if GEMINI_API_KEY else "No key!")

# Try with httpx/requests instead of SDK
import requests
import base64
import io
from PIL import Image, ImageDraw

# Create simple test image
img = Image.new('RGB', (200, 100), color='white')
draw = ImageDraw.Draw(img)
draw.text((10, 20), "Rice 1kg - Rs.145", fill='black')
draw.text((10, 50), "Milk 1L - Rs.62", fill='black')

buffer = io.BytesIO()
img.save(buffer, format='JPEG')
image_bytes = buffer.getvalue()
image_base64 = base64.b64encode(image_bytes).decode('utf-8')

# Use REST API
url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key={GEMINI_API_KEY}"

payload = {
    "contents": [{
        "parts": [
            {"text": "What items do you see in this receipt image? List them."},
            {"inline_data": {"mime_type": "image/jpeg", "data": image_base64}}
        ]
    }]
}

print("\n=== Testing Gemini Vision via REST API ===")
response = requests.post(url, json=payload)
print(f"Status: {response.status_code}")

if response.status_code == 200:
    result = response.json()
    text = result.get("candidates", [{}])[0].get("content", {}).get("parts", [{}])[0].get("text", "")
    print(f"Response: {text[:300]}")
    print("✅ Gemini Vision via REST is working!")
else:
    print(f"❌ Error: {response.text[:500]}")
