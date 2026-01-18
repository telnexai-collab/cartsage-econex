"""Test Groq and OpenRouter API keys."""
import os
import requests
from dotenv import load_dotenv

load_dotenv()

GROQ_API_KEY = os.getenv("GROQ_API_KEY")
OPENROUTER_API_KEY = os.getenv("OPENROUTER_API_KEY")

print(f"Groq API Key: {GROQ_API_KEY[:25]}..." if GROQ_API_KEY else "❌ No Groq key!")
print(f"OpenRouter API Key: {OPENROUTER_API_KEY[:25]}..." if OPENROUTER_API_KEY else "❌ No OpenRouter key!")

# Test Groq
print("\n=== Testing Groq API ===")
if GROQ_API_KEY:
    response = requests.post(
        "https://api.groq.com/openai/v1/chat/completions",
        headers={"Authorization": f"Bearer {GROQ_API_KEY}", "Content-Type": "application/json"},
        json={"model": "llama-3.1-8b-instant", "messages": [{"role": "user", "content": "Say hello"}], "max_tokens": 10}
    )
    print(f"Status: {response.status_code}")
    if response.status_code == 200:
        print(f"✅ Groq is working! Response: {response.json()['choices'][0]['message']['content']}")
    else:
        print(f"❌ Error: {response.text[:200]}")

# Test OpenRouter
print("\n=== Testing OpenRouter API ===")
if OPENROUTER_API_KEY:
    response = requests.post(
        "https://openrouter.ai/api/v1/chat/completions",
        headers={"Authorization": f"Bearer {OPENROUTER_API_KEY}", "Content-Type": "application/json"},
        json={"model": "meta-llama/llama-3.2-3b-instruct", "messages": [{"role": "user", "content": "Say hello"}], "max_tokens": 10}
    )
    print(f"Status: {response.status_code}")
    if response.status_code == 200:
        print(f"✅ OpenRouter is working! Response: {response.json()['choices'][0]['message']['content']}")
    else:
        print(f"❌ Error: {response.text[:200]}")
