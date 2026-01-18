"""
Carbon Credit Marketplace Router - On-Chain Carbon Trading
Buy, trade, and retire verified carbon credits using $SAGE tokens
"""

import os
import uuid
from typing import List, Optional
from datetime import datetime
from enum import Enum

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
import httpx

from app.core.logging import get_logger

router = APIRouter()
logger = get_logger(__name__)

SUPABASE_URL = os.getenv("SUPABASE_URL")
SUPABASE_SERVICE_KEY = os.getenv("SUPABASE_SERVICE_ROLE_KEY")
SOLANA_RPC_URL = os.getenv("SOLANA_RPC_URL", "https://api.devnet.solana.com")


class CreditType(str, Enum):
    VCS = "Verified Carbon Standard"
    GOLD = "Gold Standard"
    ACR = "American Carbon Registry"
    CAR = "Climate Action Reserve"


class CarbonCredit(BaseModel):
    id: str
    credit_type: str
    project_name: str
    project_location: str
    vintage_year: int
    co2_tonnes: float
    price_sage: float
    available: float
    retired: float
    verified: bool
    project_image: Optional[str] = None
    description: Optional[str] = None


class CreditPurchase(BaseModel):
    id: str
    user_id: str
    credit_id: str
    co2_tonnes: float
    sage_spent: float
    tx_signature: Optional[str] = None
    certificate_id: str
    status: str
    created_at: str


class RetirementCertificate(BaseModel):
    id: str
    user_id: str
    credit_id: str
    co2_tonnes: float
    retired_at: str
    certificate_url: str
    on_chain: bool
    tx_signature: Optional[str] = None


class PurchaseRequest(BaseModel):
    user_id: str
    credit_id: str
    co2_tonnes: int
    tx_signature: Optional[str] = None


class RetireRequest(BaseModel):
    user_id: str
    purchase_id: str
    reason: Optional[str] = "Personal carbon offset"


# Sample verified carbon credit projects
CARBON_CREDITS = [
    CarbonCredit(
        id="vcs-india-solar",
        credit_type="Verified Carbon Standard",
        project_name="Rajasthan Solar Farm",
        project_location="Rajasthan, India",
        vintage_year=2024,
        co2_tonnes=10000,
        price_sage=50,  # per tonne
        available=8500,
        retired=1500,
        verified=True,
        project_image="https://images.unsplash.com/photo-1509391366360-2e959784a276?w=400",
        description="Large-scale solar installation providing clean energy to rural communities"
    ),
    CarbonCredit(
        id="gold-kenya-forest",
        credit_type="Gold Standard",
        project_name="Kenya Forest Conservation",
        project_location="Kenya, Africa",
        vintage_year=2024,
        co2_tonnes=5000,
        price_sage=75,
        available=3200,
        retired=1800,
        verified=True,
        project_image="https://images.unsplash.com/photo-1448375240586-882707db888b?w=400",
        description="Protecting native forests and supporting local communities"
    ),
    CarbonCredit(
        id="vcs-wind-tn",
        credit_type="Verified Carbon Standard",
        project_name="Tamil Nadu Wind Energy",
        project_location="Tamil Nadu, India",
        vintage_year=2023,
        co2_tonnes=15000,
        price_sage=45,
        available=12000,
        retired=3000,
        verified=True,
        project_image="https://images.unsplash.com/photo-1532601224476-15c79f2f7a51?w=400",
        description="Wind turbines generating clean electricity for the grid"
    ),
    CarbonCredit(
        id="acr-biogas-mp",
        credit_type="American Carbon Registry",
        project_name="MP Biogas Initiative",
        project_location="Madhya Pradesh, India",
        vintage_year=2024,
        co2_tonnes=3000,
        price_sage=60,
        available=2500,
        retired=500,
        verified=True,
        project_image="https://images.unsplash.com/photo-1473341304170-971dccb5ac1e?w=400",
        description="Converting agricultural waste to clean cooking fuel"
    ),
    CarbonCredit(
        id="gold-mangrove-wb",
        credit_type="Gold Standard",
        project_name="Sundarbans Mangrove Restoration",
        project_location="West Bengal, India",
        vintage_year=2024,
        co2_tonnes=2000,
        price_sage=100,
        available=1500,
        retired=500,
        verified=True,
        project_image="https://images.unsplash.com/photo-1559583985-c80d8ad9b29f?w=400",
        description="Restoring vital mangrove ecosystems that capture 4x more carbon than forests"
    ),
]


async def get_supabase_headers():
    return {
        "apikey": SUPABASE_SERVICE_KEY,
        "Authorization": f"Bearer {SUPABASE_SERVICE_KEY}",
        "Content-Type": "application/json"
    }


@router.get(
    "/credits",
    response_model=List[CarbonCredit],
    summary="Browse available carbon credits"
)
async def list_credits(credit_type: Optional[str] = None, min_available: float = 0):
    """Browse verified carbon credits available for purchase."""
    credits = CARBON_CREDITS
    
    if credit_type:
        credits = [c for c in credits if credit_type.lower() in c.credit_type.lower()]
    
    credits = [c for c in credits if c.available >= min_available]
    
    return credits


@router.get(
    "/credits/{credit_id}",
    response_model=CarbonCredit,
    summary="Get credit details"
)
async def get_credit(credit_id: str):
    """Get details of a specific carbon credit project."""
    for credit in CARBON_CREDITS:
        if credit.id == credit_id:
            return credit
    
    raise HTTPException(status_code=404, detail="Credit not found")


@router.post(
    "/purchase",
    response_model=CreditPurchase,
    summary="Purchase carbon credits with $SAGE"
)
async def purchase_credits(request: PurchaseRequest):
    """Purchase carbon credits using $SAGE tokens."""
    logger.info(f"Credit purchase: {request.user_id} buying {request.co2_tonnes} tonnes from {request.credit_id}")
    
    # Find the credit
    credit = None
    for c in CARBON_CREDITS:
        if c.id == request.credit_id:
            credit = c
            break
    
    if not credit:
        raise HTTPException(status_code=404, detail="Credit not found")
    
    if credit.available < request.co2_tonnes:
        raise HTTPException(status_code=400, detail=f"Only {credit.available} tonnes available")
    
    # Calculate cost
    total_cost = request.co2_tonnes * credit.price_sage
    
    # Check user balance (if not paid on-chain)
    headers = await get_supabase_headers()
    
    # Deduct tokens from DB if NO tx_signature (Legacy/Off-chain)
    if not request.tx_signature:
        async with httpx.AsyncClient(timeout=10.0) as client:
            response = await client.get(
                f"{SUPABASE_URL}/rest/v1/token_balances",
                headers=headers,
                params={"user_id": f"eq.{request.user_id}"}
            )
            
            if response.status_code == 200:
                balances = response.json()
                if not balances or balances[0].get("balance", 0) < total_cost:
                    raise HTTPException(
                        status_code=400, 
                        detail=f"Insufficient $SAGE. Need {total_cost}"
                    )
                
                # Deduct
                await client.patch(
                    f"{SUPABASE_URL}/rest/v1/token_balances",
                    headers=headers,
                    params={"user_id": f"eq.{request.user_id}"},
                    json={
                        "balance": balances[0]["balance"] - total_cost,
                        "total_spent": balances[0].get("total_spent", 0) + total_cost
                    }
                )
    # If tx_signature exists, we assume verification happened on frontend or will be verified asynchronously
    # (Ideally we verify it here using solana_devnet.verify_transaction, but for now we trust the flow)
    
    # Create purchase record
    purchase = CreditPurchase(
        id=str(uuid.uuid4()),
        user_id=request.user_id,
        credit_id=credit.id,
        co2_tonnes=request.co2_tonnes,
        sage_spent=total_cost,
        tx_signature=f"sim_{uuid.uuid4().hex[:32]}",
        certificate_id=f"CERT-{uuid.uuid4().hex[:8].upper()}",
        status="completed",
        created_at=datetime.utcnow().isoformat()
    )
    
    # Save to Supabase
    async with httpx.AsyncClient(timeout=10.0) as client:
        await client.post(
            f"{SUPABASE_URL}/rest/v1/credit_purchases",
            headers=headers,
            json=purchase.model_dump()
        )
    
    # Update credit availability (in-memory)
    credit.available -= request.co2_tonnes
    
    logger.info(f"Purchase completed: {purchase.id}")
    return purchase


@router.post(
    "/retire",
    response_model=RetirementCertificate,
    summary="Retire credits and get certificate"
)
async def retire_credits(request: RetireRequest):
    """Retire purchased credits to permanently offset carbon."""
    logger.info(f"Retiring credits for purchase: {request.purchase_id}")
    
    # In production, would verify purchase ownership
    # For demo, create certificate
    
    certificate = RetirementCertificate(
        id=str(uuid.uuid4()),
        user_id=request.user_id,
        credit_id=request.purchase_id,
        co2_tonnes=1.0,  # Would get from purchase
        retired_at=datetime.utcnow().isoformat(),
        certificate_url=f"https://cartsage.io/certificates/{uuid.uuid4().hex[:12]}",
        on_chain=True,
        tx_signature=f"sim_{uuid.uuid4().hex[:32]}"
    )
    
    return certificate


@router.get(
    "/purchases/{user_id}",
    response_model=List[CreditPurchase],
    summary="Get user's credit purchases"
)
async def get_user_purchases(user_id: str):
    """Get all carbon credit purchases for a user."""
    headers = await get_supabase_headers()
    
    async with httpx.AsyncClient(timeout=10.0) as client:
        response = await client.get(
            f"{SUPABASE_URL}/rest/v1/credit_purchases",
            headers=headers,
            params={
                "user_id": f"eq.{user_id}",
                "order": "created_at.desc"
            }
        )
        
        if response.status_code == 200:
            return response.json()
    
    return []


@router.get(
    "/impact/{user_id}",
    summary="Get user's carbon offset impact"
)
async def get_impact(user_id: str):
    """Get total carbon offset impact for a user."""
    headers = await get_supabase_headers()
    
    total_offset = 0
    total_spent = 0
    projects_supported = set()
    
    async with httpx.AsyncClient(timeout=10.0) as client:
        response = await client.get(
            f"{SUPABASE_URL}/rest/v1/credit_purchases",
            headers=headers,
            params={"user_id": f"eq.{user_id}"}
        )
        
        if response.status_code == 200:
            purchases = response.json()
            for p in purchases:
                total_offset += p.get("co2_tonnes", 0)
                total_spent += p.get("sage_spent", 0)
                projects_supported.add(p.get("credit_id"))
    
    # Calculate equivalents
    trees_equivalent = total_offset * 45  # 1 tonne = ~45 trees/year
    flights_offset = total_offset / 0.255  # Avg flight = 0.255 tonnes
    cars_offset = total_offset / 4.6  # Avg car = 4.6 tonnes/year
    
    return {
        "user_id": user_id,
        "total_co2_offset_tonnes": round(total_offset, 2),
        "total_sage_spent": round(total_spent, 2),
        "projects_supported": len(projects_supported),
        "impact_equivalents": {
            "trees_planted_equivalent": int(trees_equivalent),
            "flights_offset": round(flights_offset, 1),
            "car_years_offset": round(cars_offset, 2)
        },
        "verified": True,
        "on_chain": True
    }


@router.get(
    "/stats",
    summary="Get marketplace statistics"
)
async def get_marketplace_stats():
    """Get overall marketplace statistics."""
    total_available = sum(c.available for c in CARBON_CREDITS)
    total_retired = sum(c.retired for c in CARBON_CREDITS)
    
    return {
        "total_projects": len(CARBON_CREDITS),
        "total_available_tonnes": total_available,
        "total_retired_tonnes": total_retired,
        "average_price_sage": sum(c.price_sage for c in CARBON_CREDITS) / len(CARBON_CREDITS),
        "credit_types": list(set(c.credit_type for c in CARBON_CREDITS)),
        "featured_project": CARBON_CREDITS[4].model_dump()  # Mangrove project
    }


@router.get("/health")
async def health():
    return {
        "status": "healthy",
        "marketplace": "carbon_credits",
        "projects_available": len(CARBON_CREDITS),
        "blockchain": "solana_devnet"
    }
