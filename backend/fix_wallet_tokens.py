"""Add tokens to eco_wallets table."""
import requests
import os
from dotenv import load_dotenv
load_dotenv()

url = os.getenv('SUPABASE_URL')
key = os.getenv('SUPABASE_SERVICE_ROLE_KEY')

headers = {
    'apikey': key, 
    'Authorization': f'Bearer {key}',
    'Content-Type': 'application/json',
    'Prefer': 'return=representation'
}

wallet_address = "31YgaYMM7EB8WRVjydhspR8LHhSzmv1kD1uz7yRJ9E9z"

# Check if wallet exists
r = requests.get(f'{url}/rest/v1/eco_wallets?wallet_address=eq.{wallet_address}', headers=headers)
print(f"Current wallet data: {r.json()}")

if r.json():
    # Update existing
    print("Updating wallet with 100 SAGE tokens...")
    r = requests.patch(
        f'{url}/rest/v1/eco_wallets?wallet_address=eq.{wallet_address}',
        headers=headers,
        json={'eco_tokens': 100, 'total_co2_saved': 5.5}
    )
    print(f"Update result: {r.status_code}")
else:
    # Insert new
    print("Creating new eco_wallet with 100 SAGE tokens...")
    data = {
        'wallet_address': wallet_address,
        'eco_tokens': 100,
        'total_co2_saved': 5.5
    }
    r = requests.post(f'{url}/rest/v1/eco_wallets', headers=headers, json=data)
    print(f"Insert result: {r.status_code} - {r.text}")

# Verify
r = requests.get(f'{url}/rest/v1/eco_wallets?wallet_address=eq.{wallet_address}', headers=headers)
print(f"Final wallet data: {r.json()}")
