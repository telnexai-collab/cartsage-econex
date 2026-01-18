"""Fix wallet balance after staked battle loss - deduct 10 SAGE."""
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

# Get current balance
r = requests.get(f'{url}/rest/v1/eco_wallets?wallet_address=eq.{wallet_address}', headers=headers)
if r.json():
    current = r.json()[0]
    current_tokens = current.get('eco_tokens', 100)
    print(f"Current tokens: {current_tokens}")
    
    # Deduct 10 SAGE for staked battle loss
    new_balance = current_tokens - 10
    print(f"After 10 SAGE loss: {new_balance}")
    
    # Update balance
    r = requests.patch(
        f'{url}/rest/v1/eco_wallets?wallet_address=eq.{wallet_address}',
        headers=headers,
        json={'eco_tokens': new_balance}
    )
    print(f"Update result: {r.status_code}")
    
    # Verify
    r = requests.get(f'{url}/rest/v1/eco_wallets?wallet_address=eq.{wallet_address}', headers=headers)
    print(f"New balance: {r.json()[0].get('eco_tokens')}")
else:
    print("Wallet not found!")
