import httpx
import os
from dotenv import load_dotenv
load_dotenv()

key = os.getenv('OPENROUTER_API_KEY')
print('Testing OpenRouter with image...')

img_b64 = "/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAMCAgMCAgMDAwMEAwMEBQgFBQQEBQoHBwYIDAoMCwsLCgoMDQ4SEA0OEQ4LCxAWEBETFBUVFQwPFxgWFBgSFBT/wAALCABkAGQBAREA/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/9oACAEBAAA/APf6KKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKj3f7X"

prompt = """Return ONLY this JSON, nothing else:
{"store_name": "FreshMart", "items": [{"name": "Rice", "quantity": 1, "unit": "kg", "price": 145, "category": "grains"}], "total": 145}"""

r = httpx.post(
    'https://openrouter.ai/api/v1/chat/completions',
    headers={
        'Authorization': f'Bearer {key}',
        'Content-Type': 'application/json',
        'HTTP-Referer': 'https://cartsage.io',
    },
    json={
        'model': 'meta-llama/llama-3.2-11b-vision-instruct',
        'messages': [{
            'role': 'user',
            'content': [
                {'type': 'text', 'text': prompt},
                {'type': 'image_url', 'image_url': {'url': f'data:image/jpeg;base64,{img_b64}'}}
            ]
        }],
        'max_tokens': 300
    },
    timeout=60
)
print('Status:', r.status_code)
print('Full response:')
print(r.text[:1000])
