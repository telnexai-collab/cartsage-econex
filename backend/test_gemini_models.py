"""Test Gemini Vision API with different model names."""
import os
import requests
import base64
import io
from PIL import Image, ImageDraw
from dotenv import load_dotenv

load_dotenv()

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")
print(f"Gemini API Key: {GEMINI_API_KEY[:20]}..." if GEMINI_API_KEY else "No key!")

# Create simple test image
img = Image.new('RGB', (200, 100), color='white')
draw = ImageDraw.Draw(img)
draw.text((10, 20), "Rice 1kg - Rs.145", fill='black')
draw.text((10, 50), "Milk 1L - Rs.62", fill='black')

buffer = io.BytesIO()
img.save(buffer, format='JPEG')
image_bytes = buffer.getvalue()
image_base64 = base64.b64encode(image_bytes).decode('utf-8')

# Try different model names
model_names = [
    "gemini-2.0-flash",
    "gemini-1.5-flash-latest",
    "gemini-1.5-flash-001",
    "gemini-pro-vision",
]

for model in model_names:
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={GEMINI_API_KEY}"
    
    payload = {
        "contents": [{
            "parts": [
                {"text": "What items do you see? Return JSON."},
                {"inline_data": {"mime_type": "image/jpeg", "data": image_base64}}
            ]
        }]
    }
    
    print(f"\n=== Testing {model} ===")
    try:
        response = requests.post(url, json=payload, timeout=30)
        print(f"Status: {response.status_code}")
        
        if response.status_code == 200:
            result = response.json()
            text = result.get("candidates", [{}])[0].get("content", {}).get("parts", [{}])[0].get("text", "")
            print(f"Response: {text[:200]}...")
            print(f"✅ {model} is working!")
            break
        else:
            error = response.json().get("error", {}).get("message", response.text[:100])
            print(f"❌ Error: {error}")
    except Exception as e:
        print(f"❌ Exception: {e}")
