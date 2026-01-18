"""Fix token balance for user."""
import requests
import os
from dotenv import load_dotenv
load_dotenv()

url = os.getenv('SUPABASE_URL')
key = os.getenv('SUPABASE_SERVICE_ROLE_KEY')

headers = {'apikey': key, 'Authorization': f'Bearer {key}'}

# Check the existing balances
r = requests.get(f'{url}/rest/v1/token_balances?limit=5', headers=headers)
print('Existing balances:')
for row in r.json()[:5]:
    print(f"  {row.get('user_id')}: {row.get('balance')} SAGE")

# Check eco_wallets table - this is what the frontend uses
print("\nEco wallets:")
r = requests.get(f'{url}/rest/v1/eco_wallets?limit=5', headers=headers)
for row in r.json()[:5]:
    print(f"  {row.get('wallet_address')[:20]}...: {row.get('eco_tokens')} tokens")
