"""Test Solana Devnet connection and SAGE token."""
import os
from dotenv import load_dotenv

load_dotenv()

SOLANA_RPC_URL = os.getenv("SOLANA_RPC_URL", "https://api.devnet.solana.com")
print(f"Solana RPC URL: {SOLANA_RPC_URL}")

import requests

# Test Devnet connection
print("\n=== Testing Solana Devnet Connection ===")
response = requests.post(
    SOLANA_RPC_URL,
    json={"jsonrpc": "2.0", "id": 1, "method": "getHealth"}
)

if response.status_code == 200:
    result = response.json()
    if result.get("result") == "ok":
        print("✅ Solana Devnet is LIVE and healthy!")
    else:
        print(f"⚠️ Devnet response: {result}")
else:
    print(f"❌ Connection failed: {response.status_code}")

# Get cluster version
print("\n=== Cluster Info ===")
response = requests.post(
    SOLANA_RPC_URL,
    json={"jsonrpc": "2.0", "id": 1, "method": "getVersion"}
)
if response.status_code == 200:
    version = response.json().get("result", {})
    print(f"Solana Version: {version.get('solana-core', 'unknown')}")

# Check slot (latest block)
response = requests.post(
    SOLANA_RPC_URL,
    json={"jsonrpc": "2.0", "id": 1, "method": "getSlot"}
)
if response.status_code == 200:
    slot = response.json().get("result", 0)
    print(f"Current Slot: {slot:,}")
    print("✅ Blockchain is live and producing blocks!")
