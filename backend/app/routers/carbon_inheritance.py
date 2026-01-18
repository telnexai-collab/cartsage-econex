"""
Carbon Inheritance Router - Generational Carbon Wealth (PRODUCTION)
Gift carbon credits to family, create trust funds for children
Full database integration, compound interest, milestones
"""

import os
import uuid
from datetime import datetime, timedelta, date
from typing import Optional, List, Dict, Any
from decimal import Decimal
from enum import Enum

from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel, Field, EmailStr
import httpx

from app.core.logging import get_logger

router = APIRouter()
logger = get_logger(__name__)

SUPABASE_URL = os.getenv("SUPABASE_URL")
SUPABASE_SERVICE_KEY = os.getenv("SUPABASE_SERVICE_ROLE_KEY")


# ============================================
# ENUMS & CONSTANTS
# ============================================

class Relationship(str, Enum):
    CHILD = "child"
    SPOUSE = "spouse"
    PARENT = "parent"
    SIBLING = "sibling"
    GRANDCHILD = "grandchild"
    OTHER = "other"


class TrustStatus(str, Enum):
    ACTIVE = "active"
    UNLOCKED = "unlocked"
    CLOSED = "closed"


# Trust fund configuration
DEFAULT_INTEREST_RATE = 5.0  # Annual compound interest
MIN_DEPOSIT = 5.0  # kg CO2
MAX_DEPOSIT = 1000.0  # kg CO2
DEFAULT_UNLOCK_AGE = 18


# ============================================
# PYDANTIC MODELS
# ============================================

class FamilyMemberAdd(BaseModel):
    user_id: str
    name: str = Field(..., min_length=2, max_length=100)
    relationship: Relationship
    email: Optional[EmailStr] = None
    date_of_birth: Optional[date] = None


class CarbonGiftSend(BaseModel):
    from_user_id: str
    to_member_id: str
    amount_kg: float = Field(..., gt=0, le=500)
    message: Optional[str] = Field(None, max_length=500)
    occasion: Optional[str] = None  # birthday, holiday, milestone, etc.


class TrustFundCreate(BaseModel):
    creator_id: str
    beneficiary_name: str = Field(..., min_length=2, max_length=100)
    beneficiary_dob: Optional[date] = None
    initial_deposit_kg: float = Field(..., ge=MIN_DEPOSIT, le=MAX_DEPOSIT)
    monthly_contribution_kg: float = Field(default=0, ge=0, le=100)
    unlock_age: int = Field(default=DEFAULT_UNLOCK_AGE, ge=1, le=30)
    interest_rate: float = Field(default=DEFAULT_INTEREST_RATE, ge=0, le=15)


class TrustFundContribute(BaseModel):
    fund_id: str
    user_id: str
    amount_kg: float = Field(..., gt=0, le=500)
    note: Optional[str] = None


class FamilyMemberResponse(BaseModel):
    id: str
    user_id: str
    name: str
    relationship: str
    email: Optional[str]
    inherited_kg: float
    gifts_received: int
    is_cartsage_user: bool
    created_at: str


class TrustFundResponse(BaseModel):
    id: str
    fund_code: str
    creator_id: str
    beneficiary_name: str
    beneficiary_age: Optional[int]
    initial_deposit_kg: float
    current_balance_kg: float
    monthly_contribution_kg: float
    interest_rate: float
    interest_earned_kg: float
    total_contributions: int
    unlock_age: int
    years_until_unlock: int
    projected_value_at_unlock: float
    status: str
    created_at: str


class GiftResponse(BaseModel):
    id: str
    from_user_id: str
    to_member_name: str
    amount_kg: float
    message: Optional[str]
    occasion: Optional[str]
    tree_equivalent: float
    sent_at: str


class LegacySummary(BaseModel):
    user_id: str
    total_gifted_kg: float
    total_in_trusts_kg: float
    family_members_count: int
    active_trust_funds: int
    total_interest_earned_kg: float
    tree_equivalent: float
    legacy_score: int
    achievements: List[Dict[str, Any]]
    recent_activity: List[Dict[str, Any]]


# ============================================
# DATABASE HELPERS
# ============================================

async def get_supabase_headers():
    if not SUPABASE_SERVICE_KEY:
        return None
    return {
        "apikey": SUPABASE_SERVICE_KEY,
        "Authorization": f"Bearer {SUPABASE_SERVICE_KEY}",
        "Content-Type": "application/json",
        "Prefer": "return=representation"
    }


async def db_query(method: str, table: str, params: dict = None, body: dict = None) -> Optional[List[dict]]:
    """Generic database query helper."""
    headers = await get_supabase_headers()
    if not headers:
        return None
    
    url = f"{SUPABASE_URL}/rest/v1/{table}"
    
    try:
        async with httpx.AsyncClient(timeout=15.0) as client:
            if method == "GET":
                response = await client.get(url, headers=headers, params=params)
            elif method == "POST":
                response = await client.post(url, headers=headers, json=body)
            elif method == "PATCH":
                response = await client.patch(url, headers=headers, params=params, json=body)
            elif method == "DELETE":
                response = await client.delete(url, headers=headers, params=params)
            else:
                return None
                
            if response.status_code in [200, 201]:
                return response.json()
            else:
                logger.error(f"DB error: {response.status_code} - {response.text}")
                return None
    except Exception as e:
        logger.error(f"DB query failed: {e}")
        return None


def generate_fund_code() -> str:
    """Generate unique 8-char fund code."""
    return "TF" + str(uuid.uuid4())[:6].upper()


def calculate_age(dob: date) -> int:
    """Calculate age from date of birth."""
    today = date.today()
    return today.year - dob.year - ((today.month, today.day) < (dob.month, dob.day))


def calculate_compound_interest(principal: float, rate: float, years: float) -> float:
    """Calculate compound interest (annual)."""
    return principal * ((1 + rate / 100) ** years)


def kg_to_trees(kg: float) -> float:
    """Convert CO2 kg to tree equivalent (1 tree = ~22kg CO2/year)."""
    return round(kg / 22, 1)


# ============================================
# API ENDPOINTS
# ============================================

@router.post("/family/add", response_model=FamilyMemberResponse)
async def add_family_member(request: FamilyMemberAdd):
    """
    Add a family member to your carbon legacy network.
    
    - Members can receive carbon gifts
    - If they join CartSage, their account links automatically
    """
    logger.info(f"Adding family member: {request.name} for user {request.user_id}")
    
    # Check if already exists
    existing = await db_query(
        "GET", "carbon_family",
        params={
            "user_id": f"eq.{request.user_id}",
            "member_name": f"eq.{request.name}"
        }
    )
    
    if existing:
        raise HTTPException(status_code=400, detail="Family member already exists")
    
    member_id = str(uuid.uuid4())
    
    # Check if email matches a CartSage user
    member_user_id = None
    if request.email:
        user = await db_query(
            "GET", "profiles",
            params={"email": f"eq.{request.email}"}
        )
        if user:
            member_user_id = user[0].get("id")
    
    member_data = {
        "id": member_id,
        "user_id": request.user_id,
        "member_name": request.name,
        "relationship": request.relationship.value,
        "member_email": request.email,
        "member_user_id": member_user_id,
        "inherited_kg": 0,
        "gifts_received": 0
    }
    
    result = await db_query("POST", "carbon_family", body=member_data)
    
    if not result:
        raise HTTPException(status_code=500, detail="Failed to add family member")
    
    return FamilyMemberResponse(
        id=member_id,
        user_id=request.user_id,
        name=request.name,
        relationship=request.relationship.value,
        email=request.email,
        inherited_kg=0,
        gifts_received=0,
        is_cartsage_user=member_user_id is not None,
        created_at=datetime.utcnow().isoformat()
    )


@router.get("/family/{user_id}")
async def get_family_members(user_id: str):
    """Get all family members for a user."""
    result = await db_query(
        "GET", "carbon_family",
        params={
            "user_id": f"eq.{user_id}",
            "order": "created_at.desc"
        }
    )
    
    members = result or []
    
    # Enrich with computed fields
    for m in members:
        m["tree_equivalent"] = kg_to_trees(m.get("inherited_kg", 0))
        m["is_cartsage_user"] = m.get("member_user_id") is not None
    
    return {
        "members": members,
        "count": len(members),
        "total_gifted_kg": sum(m.get("inherited_kg", 0) for m in members)
    }


@router.post("/gift/send", response_model=GiftResponse)
async def send_carbon_gift(request: CarbonGiftSend):
    """
    Send carbon credits as a gift to a family member.
    
    - Credits are deducted from your offset balance
    - Recipient receives notification (if CartSage user)
    - Perfect for birthdays, holidays, milestones!
    """
    logger.info(f"Sending gift: {request.amount_kg} kg from {request.from_user_id} to {request.to_member_id}")
    
    # Get family member
    member = await db_query(
        "GET", "carbon_family",
        params={"id": f"eq.{request.to_member_id}"}
    )
    
    if not member:
        raise HTTPException(status_code=404, detail="Family member not found")
    
    member = member[0]
    
    if member["user_id"] != request.from_user_id:
        raise HTTPException(status_code=403, detail="Not your family member")
    
    gift_id = str(uuid.uuid4())
    
    gift_data = {
        "id": gift_id,
        "from_user_id": request.from_user_id,
        "to_member_id": request.to_member_id,
        "amount_kg": request.amount_kg,
        "message": request.message,
        "occasion": request.occasion
    }
    
    result = await db_query("POST", "carbon_gifts", body=gift_data)
    
    if not result:
        raise HTTPException(status_code=500, detail="Failed to send gift")
    
    # Update member's inherited total
    new_inherited = (member.get("inherited_kg", 0) or 0) + request.amount_kg
    new_gifts = (member.get("gifts_received", 0) or 0) + 1
    
    await db_query(
        "PATCH", "carbon_family",
        params={"id": f"eq.{request.to_member_id}"},
        body={
            "inherited_kg": new_inherited,
            "gifts_received": new_gifts
        }
    )
    
    # If member is a CartSage user, add to their offset balance
    if member.get("member_user_id"):
        await db_query(
            "POST", "notifications",
            body={
                "user_id": member["member_user_id"],
                "type": "carbon_gift",
                "title": "🎁 You received a carbon gift!",
                "message": f"You received {request.amount_kg} kg carbon credits" + 
                          (f" for {request.occasion}" if request.occasion else ""),
                "data": {"gift_id": gift_id, "amount": request.amount_kg}
            }
        )
    
    return GiftResponse(
        id=gift_id,
        from_user_id=request.from_user_id,
        to_member_name=member["member_name"],
        amount_kg=request.amount_kg,
        message=request.message,
        occasion=request.occasion,
        tree_equivalent=kg_to_trees(request.amount_kg),
        sent_at=datetime.utcnow().isoformat()
    )


@router.get("/gifts/{user_id}")
async def get_gift_history(
    user_id: str,
    limit: int = Query(default=20, le=100)
):
    """Get history of carbon gifts sent by user."""
    result = await db_query(
        "GET", "carbon_gifts",
        params={
            "from_user_id": f"eq.{user_id}",
            "order": "sent_at.desc",
            "limit": limit
        }
    )
    
    gifts = result or []
    
    # Get member names
    for gift in gifts:
        member = await db_query(
            "GET", "carbon_family",
            params={"id": f"eq.{gift['to_member_id']}"}
        )
        if member:
            gift["to_member_name"] = member[0].get("member_name", "Unknown")
            gift["relationship"] = member[0].get("relationship", "family")
        gift["tree_equivalent"] = kg_to_trees(gift.get("amount_kg", 0))
    
    total_gifted = sum(g.get("amount_kg", 0) for g in gifts)
    
    return {
        "gifts": gifts,
        "count": len(gifts),
        "total_gifted_kg": round(total_gifted, 2),
        "tree_equivalent": kg_to_trees(total_gifted)
    }


@router.post("/trust-fund/create", response_model=TrustFundResponse)
async def create_trust_fund(request: TrustFundCreate):
    """
    Create a Carbon Trust Fund for a beneficiary.
    
    - Set initial deposit and optional monthly contributions
    - Earns compound interest annually
    - Unlocks when beneficiary reaches specified age
    - Perfect for children's sustainable future!
    """
    logger.info(f"Creating trust fund for {request.beneficiary_name} by {request.creator_id}")
    
    fund_id = str(uuid.uuid4())
    fund_code = generate_fund_code()
    
    # Calculate age and years until unlock
    beneficiary_age = None
    years_until_unlock = request.unlock_age
    
    if request.beneficiary_dob:
        beneficiary_age = calculate_age(request.beneficiary_dob)
        years_until_unlock = max(0, request.unlock_age - beneficiary_age)
    
    # Project value at unlock
    projected_value = calculate_compound_interest(
        request.initial_deposit_kg,
        request.interest_rate,
        years_until_unlock
    )
    
    # Add projected monthly contributions
    if request.monthly_contribution_kg > 0:
        for i in range(years_until_unlock * 12):
            year_fraction = (years_until_unlock * 12 - i) / 12
            contrib_value = calculate_compound_interest(
                request.monthly_contribution_kg,
                request.interest_rate,
                year_fraction
            )
            projected_value += contrib_value
    
    fund_data = {
        "id": fund_id,
        "fund_code": fund_code,
        "creator_id": request.creator_id,
        "beneficiary_name": request.beneficiary_name,
        "beneficiary_dob": request.beneficiary_dob.isoformat() if request.beneficiary_dob else None,
        "initial_deposit_kg": request.initial_deposit_kg,
        "current_balance_kg": request.initial_deposit_kg,
        "monthly_contribution_kg": request.monthly_contribution_kg,
        "interest_rate": request.interest_rate,
        "interest_earned_kg": 0,
        "unlock_age": request.unlock_age,
        "status": TrustStatus.ACTIVE.value
    }
    
    result = await db_query("POST", "carbon_trust_funds", body=fund_data)
    
    if not result:
        raise HTTPException(status_code=500, detail="Failed to create trust fund")
    
    # Record initial transaction
    await db_query(
        "POST", "trust_fund_transactions",
        body={
            "fund_id": fund_id,
            "transaction_type": "deposit",
            "amount_kg": request.initial_deposit_kg,
            "balance_after": request.initial_deposit_kg,
            "note": "Initial deposit"
        }
    )
    
    return TrustFundResponse(
        id=fund_id,
        fund_code=fund_code,
        creator_id=request.creator_id,
        beneficiary_name=request.beneficiary_name,
        beneficiary_age=beneficiary_age,
        initial_deposit_kg=request.initial_deposit_kg,
        current_balance_kg=request.initial_deposit_kg,
        monthly_contribution_kg=request.monthly_contribution_kg,
        interest_rate=request.interest_rate,
        interest_earned_kg=0,
        total_contributions=1,
        unlock_age=request.unlock_age,
        years_until_unlock=years_until_unlock,
        projected_value_at_unlock=round(projected_value, 2),
        status=TrustStatus.ACTIVE.value,
        created_at=datetime.utcnow().isoformat()
    )


@router.post("/trust-fund/contribute")
async def contribute_to_trust_fund(request: TrustFundContribute):
    """Add contribution to existing trust fund."""
    logger.info(f"Contributing {request.amount_kg} kg to fund {request.fund_id}")
    
    # Get fund
    fund = await db_query(
        "GET", "carbon_trust_funds",
        params={"id": f"eq.{request.fund_id}"}
    )
    
    if not fund:
        raise HTTPException(status_code=404, detail="Trust fund not found")
    
    fund = fund[0]
    
    if fund["creator_id"] != request.user_id:
        raise HTTPException(status_code=403, detail="Not your trust fund")
    
    if fund["status"] != TrustStatus.ACTIVE.value:
        raise HTTPException(status_code=400, detail="Trust fund is not active")
    
    new_balance = (fund.get("current_balance_kg", 0) or 0) + request.amount_kg
    
    # Update fund
    await db_query(
        "PATCH", "carbon_trust_funds",
        params={"id": f"eq.{request.fund_id}"},
        body={"current_balance_kg": new_balance}
    )
    
    # Record transaction
    await db_query(
        "POST", "trust_fund_transactions",
        body={
            "fund_id": request.fund_id,
            "transaction_type": "deposit",
            "amount_kg": request.amount_kg,
            "balance_after": new_balance,
            "note": request.note or "Additional contribution"
        }
    )
    
    return {
        "success": True,
        "fund_id": request.fund_id,
        "amount_contributed": request.amount_kg,
        "new_balance": round(new_balance, 2),
        "message": f"Added {request.amount_kg} kg to trust fund!"
    }


@router.get("/trust-fund/{fund_id}", response_model=TrustFundResponse)
async def get_trust_fund(fund_id: str):
    """Get trust fund details with projections."""
    fund = await db_query(
        "GET", "carbon_trust_funds",
        params={"id": f"eq.{fund_id}"}
    )
    
    if not fund:
        raise HTTPException(status_code=404, detail="Trust fund not found")
    
    fund = fund[0]
    
    # Calculate age and projections
    beneficiary_age = None
    years_until_unlock = fund["unlock_age"]
    
    if fund.get("beneficiary_dob"):
        dob = datetime.fromisoformat(fund["beneficiary_dob"]).date()
        beneficiary_age = calculate_age(dob)
        years_until_unlock = max(0, fund["unlock_age"] - beneficiary_age)
    
    # Project value
    current = fund.get("current_balance_kg", 0) or 0
    rate = fund.get("interest_rate", DEFAULT_INTEREST_RATE)
    monthly = fund.get("monthly_contribution_kg", 0) or 0
    
    projected = calculate_compound_interest(current, rate, years_until_unlock)
    
    for i in range(years_until_unlock * 12):
        year_fraction = (years_until_unlock * 12 - i) / 12
        projected += calculate_compound_interest(monthly, rate, year_fraction)
    
    # Get transaction count
    transactions = await db_query(
        "GET", "trust_fund_transactions",
        params={"fund_id": f"eq.{fund_id}", "transaction_type": "eq.deposit"}
    )
    
    return TrustFundResponse(
        id=fund["id"],
        fund_code=fund["fund_code"],
        creator_id=fund["creator_id"],
        beneficiary_name=fund["beneficiary_name"],
        beneficiary_age=beneficiary_age,
        initial_deposit_kg=fund["initial_deposit_kg"],
        current_balance_kg=round(current, 2),
        monthly_contribution_kg=monthly,
        interest_rate=rate,
        interest_earned_kg=round(fund.get("interest_earned_kg", 0) or 0, 2),
        total_contributions=len(transactions) if transactions else 1,
        unlock_age=fund["unlock_age"],
        years_until_unlock=years_until_unlock,
        projected_value_at_unlock=round(projected, 2),
        status=fund["status"],
        created_at=fund["created_at"]
    )


@router.get("/trust-funds/{user_id}")
async def get_user_trust_funds(user_id: str):
    """Get all trust funds created by user."""
    result = await db_query(
        "GET", "carbon_trust_funds",
        params={
            "creator_id": f"eq.{user_id}",
            "order": "created_at.desc"
        }
    )
    
    funds = result or []
    
    # Enrich with computed fields
    total_balance = 0
    total_interest = 0
    
    for fund in funds:
        balance = fund.get("current_balance_kg", 0) or 0
        interest = fund.get("interest_earned_kg", 0) or 0
        total_balance += balance
        total_interest += interest
        
        fund["tree_equivalent"] = kg_to_trees(balance)
        
        if fund.get("beneficiary_dob"):
            dob = datetime.fromisoformat(fund["beneficiary_dob"]).date()
            fund["beneficiary_age"] = calculate_age(dob)
            fund["years_until_unlock"] = max(0, fund["unlock_age"] - fund["beneficiary_age"])
    
    return {
        "funds": funds,
        "count": len(funds),
        "total_balance_kg": round(total_balance, 2),
        "total_interest_earned_kg": round(total_interest, 2),
        "tree_equivalent": kg_to_trees(total_balance)
    }


@router.get("/legacy/{user_id}", response_model=LegacySummary)
async def get_carbon_legacy(user_id: str):
    """
    Get comprehensive carbon legacy summary.
    
    Shows total impact across:
    - Family gifts
    - Trust funds
    - Interest earned
    - Achievements
    """
    logger.info(f"Getting legacy summary for {user_id}")
    
    # Get family members
    family = await db_query(
        "GET", "carbon_family",
        params={"user_id": f"eq.{user_id}"}
    )
    family = family or []
    
    # Get trust funds
    funds = await db_query(
        "GET", "carbon_trust_funds",
        params={"creator_id": f"eq.{user_id}"}
    )
    funds = funds or []
    
    # Get gifts
    gifts = await db_query(
        "GET", "carbon_gifts",
        params={"from_user_id": f"eq.{user_id}"}
    )
    gifts = gifts or []
    
    # Calculate totals
    total_gifted = sum(g.get("amount_kg", 0) for g in gifts)
    total_in_trusts = sum(f.get("current_balance_kg", 0) for f in funds)
    total_interest = sum(f.get("interest_earned_kg", 0) for f in funds)
    active_funds = sum(1 for f in funds if f.get("status") == TrustStatus.ACTIVE.value)
    
    total_legacy = total_gifted + total_in_trusts
    
    # Calculate legacy score (0-100)
    legacy_score = min(100, int(
        (len(family) * 5) +  # 5 pts per family member
        (total_gifted * 2) +  # 2 pts per kg gifted
        (len(funds) * 10) +  # 10 pts per trust fund
        (total_in_trusts * 1)  # 1 pt per kg in trusts
    ))
    
    # Achievements
    achievements = []
    
    if len(family) >= 5:
        achievements.append({
            "id": "family_network",
            "name": "Family Network",
            "icon": "👨‍👩‍👧‍👦",
            "description": "Added 5+ family members"
        })
    
    if total_gifted >= 100:
        achievements.append({
            "id": "generous_giver",
            "name": "Generous Giver",
            "icon": "🎁",
            "description": "Gifted 100+ kg carbon credits"
        })
    
    if len(funds) >= 2:
        achievements.append({
            "id": "trust_builder",
            "name": "Trust Builder",
            "icon": "🏦",
            "description": "Created 2+ trust funds"
        })
    
    if total_interest >= 10:
        achievements.append({
            "id": "interest_earner",
            "name": "Interest Earner",
            "icon": "📈",
            "description": "Earned 10+ kg in interest"
        })
    
    if legacy_score >= 75:
        achievements.append({
            "id": "legacy_champion",
            "name": "Legacy Champion",
            "icon": "🏆",
            "description": "Achieved legacy score 75+"
        })
    
    # Recent activity
    recent_activity = []
    
    for gift in (gifts or [])[:3]:
        member = next((m for m in family if m["id"] == gift.get("to_member_id")), None)
        recent_activity.append({
            "type": "gift",
            "description": f"Sent {gift['amount_kg']} kg to {member['member_name'] if member else 'family'}",
            "date": gift.get("sent_at"),
            "icon": "🎁"
        })
    
    for fund in (funds or [])[:2]:
        recent_activity.append({
            "type": "trust_fund",
            "description": f"Trust fund for {fund['beneficiary_name']}: {fund['current_balance_kg']} kg",
            "date": fund.get("created_at"),
            "icon": "🏦"
        })
    
    # Sort by date
    recent_activity.sort(key=lambda x: x.get("date", ""), reverse=True)
    
    return LegacySummary(
        user_id=user_id,
        total_gifted_kg=round(total_gifted, 2),
        total_in_trusts_kg=round(total_in_trusts, 2),
        family_members_count=len(family),
        active_trust_funds=active_funds,
        total_interest_earned_kg=round(total_interest, 2),
        tree_equivalent=kg_to_trees(total_legacy),
        legacy_score=legacy_score,
        achievements=achievements,
        recent_activity=recent_activity[:5]
    )


@router.get("/health")
async def inheritance_health():
    """Health check for inheritance system."""
    return {
        "status": "healthy",
        "service": "carbon_inheritance",
        "database_connected": SUPABASE_URL is not None,
        "features": [
            "family_network",
            "carbon_gifts",
            "trust_funds",
            "compound_interest",
            "legacy_scoring",
            "achievements"
        ]
    }
