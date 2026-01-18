"""Test the OCR endpoint with a real receipt image"""
import httpx
import base64
import os
from PIL import Image
import io

# Create a simple test receipt-like image
print("Creating test receipt image...")
img = Image.new('RGB', (300, 400), color='white')
from PIL import ImageDraw
draw = ImageDraw.Draw(img)

# Draw receipt text
draw.text((80, 20), "FRESH MART", fill='black')
draw.text((60, 50), "MG Road, Bengaluru", fill='gray')
draw.line((20, 80, 280, 80), fill='black')
draw.text((20, 100), "Rice 1kg", fill='black')
draw.text((220, 100), "145", fill='black')
draw.text((20, 130), "Milk 1L", fill='black')
draw.text((220, 130), "62", fill='black')
draw.text((20, 160), "Paneer 200g", fill='black')
draw.text((220, 160), "85", fill='black')
draw.text((20, 190), "Tomatoes 500g", fill='black')
draw.text((220, 190), "35", fill='black')
draw.text((20, 220), "Chicken 500g", fill='black')
draw.text((220, 220), "165", fill='black')
draw.line((20, 260, 280, 260), fill='black')
draw.text((20, 280), "TOTAL", fill='black')
draw.text((200, 280), "Rs 492", fill='black')

# Save to buffer
buffer = io.BytesIO()
img.save(buffer, format='JPEG', quality=90)
buffer.seek(0)

print("Uploading to OCR endpoint...")

# Upload to API
files = {'file': ('receipt.jpg', buffer, 'image/jpeg')}

try:
    response = httpx.post(
        'http://localhost:8000/api/v1/ocr/quick-scan',
        files=files,
        timeout=120.0
    )
    
    print(f"Status: {response.status_code}")
    
    if response.status_code == 200:
        data = response.json()
        print("\n✅ SUCCESS!")
        print(f"Items found: {data['items_count']}")
        print(f"Total CO2: {data['total_co2']} kg")
        print(f"Impact: {data['impact_equivalent']}")
        print("\nItems:")
        for item in data['items']:
            print(f"  - {item['name']}: {item['co2_total']} kg CO2")
        print("\nEco Tips:")
        for tip in data['eco_tips']:
            print(f"  {tip}")
    else:
        print(f"❌ ERROR: {response.text[:500]}")
        
except Exception as e:
    print(f"❌ Request failed: {e}")
