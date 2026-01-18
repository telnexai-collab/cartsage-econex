"""Test OpenRouter API with new key."""
import requests
import base64
import io
import os
from PIL import Image, ImageDraw

OPENROUTER_API_KEY = os.getenv("OPENROUTER_API_KEY", "")
if not OPENROUTER_API_KEY:
    print("❌ OPENROUTER_API_KEY not set in environment!")
    exit(1)
print(f"OpenRouter API Key: {OPENROUTER_API_KEY[:25]}...")

# Create simple test image with receipt text
img = Image.new('RGB', (300, 150), color='white')
draw = ImageDraw.Draw(img)
draw.text((10, 10), "FRESH MART", fill='black')
draw.text((10, 30), "Rice 1kg - Rs.145", fill='black')
draw.text((10, 50), "Milk 1L - Rs.62", fill='black')
draw.text((10, 70), "Chicken 500g - Rs.185", fill='black')
draw.text((10, 90), "Total: Rs.392", fill='black')

buffer = io.BytesIO()
img.save(buffer, format='JPEG')
image_bytes = buffer.getvalue()
image_base64 = base64.b64encode(image_bytes).decode('utf-8')

# Test different vision models on OpenRouter
models = [
    "meta-llama/llama-3.2-11b-vision-instruct",
    "google/gemini-flash-1.5",
    "anthropic/claude-3-haiku",
    "openai/gpt-4o-mini",
]

for model in models:
    print(f"\n=== Testing {model} ===")
    
    headers = {
        "Authorization": f"Bearer {OPENROUTER_API_KEY}",
        "Content-Type": "application/json",
        "HTTP-Referer": "https://cartsage.vercel.app",
        "X-Title": "CartSage"
    }
    
    payload = {
        "model": model,
        "messages": [{
            "role": "user",
            "content": [
                {"type": "text", "text": "What items do you see in this receipt? Return as JSON."},
                {"type": "image_url", "image_url": {"url": f"data:image/jpeg;base64,{image_base64}"}}
            ]
        }],
        "max_tokens": 500
    }
    
    try:
        response = requests.post(
            "https://openrouter.ai/api/v1/chat/completions",
            headers=headers,
            json=payload,
            timeout=60
        )
        
        print(f"Status: {response.status_code}")
        
        if response.status_code == 200:
            result = response.json()
            content = result.get("choices", [{}])[0].get("message", {}).get("content", "")
            print(f"Response: {content[:300]}...")
            print(f"✅ {model} is working!")
            break
        else:
            error = response.json() if response.text else response.text
            print(f"❌ Error: {error}")
    except Exception as e:
        print(f"❌ Exception: {e}")
