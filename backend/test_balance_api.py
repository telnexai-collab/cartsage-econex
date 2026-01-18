"""Test the correct balance API endpoint."""
import requests

# Test solana router
url = "http://localhost:8000/api/v1/solana/balance/31YgaYMM7EB8WRVjydhspR8LHhSzmv1kD1uz7yRJ9E9z"
r = requests.get(url)
print(f"Solana router: {r.status_code}")
print(f"Response: {r.json()}")
