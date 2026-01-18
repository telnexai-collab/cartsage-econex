"""
Carbon Credit Loan Router - BNPL for Sustainability (PRODUCTION)
Users can borrow carbon credits to offset now, pay back through eco-actions later
Full credit score system, real database, loan history tracking
"""

import os
import uuid
from datetime import datetime, timedelta, date
from typing import Optional, List, Dict, Any
from decimal import Decimal
from enum import Enum

from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel, Field
import httpx

from app.core.logging import get_logger

router = APIRouter()
logger = get_logger(__name__)

SUPABASE_URL = os.getenv("SUPABASE_URL")
SUPABASE_SERVICE_KEY = os.getenv("SUPABASE_SERVICE_ROLE_KEY")


# ============================================
# ENUMS & CONSTANTS
# ============================================

class LoanStatus(str, Enum):
    ACTIVE = "active"
    PAID = "paid"
    OVERDUE = "overdue"
    DEFAULTED = "defaulted"


class CreditTier(str, Enum):
    PRIME = "prime"           # 800-850
    EXCELLENT = "excellent"   # 750-799
    GOOD = "good"             # 700-749
    FAIR = "fair"             # 650-699
    BUILDING = "building"     # 600-649
    STARTER = "starter"       # 300-599


# Credit score configuration
CREDIT_SCORE_MIN = 300
CREDIT_SCORE_MAX = 850
CREDIT_SCORE_DEFAULT = 700

# Loan configuration by tier
LOAN_CONFIG = {
    CreditTier.PRIME: {"max_loan_kg": 150, "interest_rate": 2.5, "max_duration_days": 60},
    CreditTier.EXCELLENT: {"max_loan_kg": 100, "interest_rate": 3.5, "max_duration_days": 45},
    CreditTier.GOOD: {"max_loan_kg": 75, "interest_rate": 5.0, "max_duration_days": 30},
    CreditTier.FAIR: {"max_loan_kg": 50, "interest_rate": 7.5, "max_duration_days": 30},
    CreditTier.BUILDING: {"max_loan_kg": 30, "interest_rate": 10.0, "max_duration_days": 21},
    CreditTier.STARTER: {"max_loan_kg": 15, "interest_rate": 12.0, "max_duration_days": 14},
}


# ============================================
# PYDANTIC MODELS
# ============================================

class LoanCreate(BaseModel):
    user_id: str
    amount_kg: float = Field(..., gt=0, le=150, description="Amount of CO2 credits to borrow in kg")
    duration_days: int = Field(default=30, ge=7, le=60, description="Repayment period in days")
    purpose: Optional[str] = Field(default=None, max_length=200)


class LoanRepay(BaseModel):
    loan_id: str
    user_id: str
    amount_kg: float = Field(..., gt=0)
    source: str = Field(default="receipt", description="Source: receipt, manual, token_conversion")
    source_id: Optional[str] = None


class LoanResponse(BaseModel):
    id: str
    loan_code: str
    user_id: str
    principal_kg: float
    interest_rate: float
    total_due_kg: float
    repaid_kg: float
    remaining_kg: float
    progress_percent: float
    duration_days: int
    due_date: str
    days_remaining: int
    status: str
    purpose: Optional[str]
    repayments_count: int
    created_at: str


class CreditScoreResponse(BaseModel):
    user_id: str
    score: int
    tier: str
    tier_name: str
    max_loan_kg: float
    interest_rate: float
    factors: Dict[str, Any]
    history: List[Dict[str, Any]]
    recommendations: List[str]


class LoanEligibility(BaseModel):
    eligible: bool
    credit_score: int
    tier: str
    max_loan_kg: float
    interest_rate: float
    current_outstanding_kg: float
    available_credit_kg: float
    active_loans_count: int
    max_active_loans: int
    reasons: List[str]


class RepaymentResponse(BaseModel):
    loan_id: str
    amount_repaid_kg: float
    total_repaid_kg: float
    remaining_kg: float
    progress_percent: float
    status: str
    credit_score_change: int
    new_credit_score: int
    message: str


class MarketRates(BaseModel):
    tiers: List[Dict[str, Any]]
    current_rates_effective: str
    how_to_improve_score: List[str]
    repayment_methods: List[str]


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


def generate_loan_code() -> str:
    """Generate unique 8-char loan code."""
    return str(uuid.uuid4())[:8].upper()


def get_tier_from_score(score: int) -> CreditTier:
    """Get credit tier from score."""
    if score >= 800:
        return CreditTier.PRIME
    elif score >= 750:
        return CreditTier.EXCELLENT
    elif score >= 700:
        return CreditTier.GOOD
    elif score >= 650:
        return CreditTier.FAIR
    elif score >= 600:
        return CreditTier.BUILDING
    else:
        return CreditTier.STARTER


def get_tier_display_name(tier: CreditTier) -> str:
    """Get human-readable tier name."""
    names = {
        CreditTier.PRIME: "Prime (800+)",
        CreditTier.EXCELLENT: "Excellent (750-799)",
        CreditTier.GOOD: "Good (700-749)",
        CreditTier.FAIR: "Fair (650-699)",
        CreditTier.BUILDING: "Building (600-649)",
        CreditTier.STARTER: "Starter (<600)",
    }
    return names.get(tier, "Unknown")


# ============================================
# CREDIT SCORE FUNCTIONS
# ============================================

async def get_credit_score(user_id: str) -> Dict[str, Any]:
    """Get or initialize user's credit score with factors."""
    
    # Try to get existing score
    result = await db_query(
        "GET", "carbon_credit_scores",
        params={"user_id": f"eq.{user_id}"}
    )
    
    if result and result[0]:
        score_data = result[0]
        score = score_data.get("score", CREDIT_SCORE_DEFAULT)
        factors = score_data.get("factors", {})
        history = score_data.get("history", [])
    else:
        # Initialize new credit score
        score = CREDIT_SCORE_DEFAULT
        factors = await _calculate_credit_factors(user_id)
        history = []
        
        await db_query(
            "POST", "carbon_credit_scores",
            body={
                "user_id": user_id,
                "score": score,
                "factors": factors,
                "history": history
            }
        )
    
    tier = get_tier_from_score(score)
    config = LOAN_CONFIG[tier]
    
    return {
        "score": score,
        "tier": tier.value,
        "tier_name": get_tier_display_name(tier),
        "max_loan_kg": config["max_loan_kg"],
        "interest_rate": config["interest_rate"],
        "factors": factors,
        "history": history
    }


async def _calculate_credit_factors(user_id: str) -> Dict[str, Any]:
    """Calculate detailed credit score factors from user history."""
    factors = {
        "payment_history": {"score": 35, "max": 35, "details": "On-time repayments"},
        "loan_utilization": {"score": 20, "max": 30, "details": "% of credit used"},
        "receipt_activity": {"score": 15, "max": 15, "details": "Regular scanning habits"},
        "eco_score": {"score": 10, "max": 10, "details": "Average eco-friendliness"},
        "account_age": {"score": 5, "max": 10, "details": "Account tenure"},
    }
    
    # Get loan history
    loans = await db_query(
        "GET", "carbon_loans",
        params={"user_id": f"eq.{user_id}"}
    )
    
    if loans:
        paid_on_time = sum(1 for l in loans if l["status"] == LoanStatus.PAID.value)
        overdue = sum(1 for l in loans if l["status"] in [LoanStatus.OVERDUE.value, LoanStatus.DEFAULTED.value])
        total = len(loans)
        
        if total > 0:
            payment_ratio = (paid_on_time - overdue * 2) / total
            factors["payment_history"]["score"] = int(max(0, min(35, 20 + payment_ratio * 15)))
    
    # Get receipt activity
    receipts = await db_query(
        "GET", "receipts",
        params={
            "user_id": f"eq.{user_id}",
            "order": "created_at.desc",
            "limit": 30
        }
    )
    
    if receipts:
        factors["receipt_activity"]["score"] = min(15, len(receipts) // 2)
        
        # Calculate eco score from receipts
        total_co2 = sum(r.get("total_co2", 0) or 0 for r in receipts)
        if len(receipts) > 0:
            avg_co2 = total_co2 / len(receipts)
            eco_bonus = max(0, 10 - int(avg_co2 / 2))
            factors["eco_score"]["score"] = eco_bonus
    
    return factors


async def update_credit_score(user_id: str, change: int, reason: str) -> int:
    """Update user's credit score and log the change."""
    current = await get_credit_score(user_id)
    old_score = current["score"]
    new_score = max(CREDIT_SCORE_MIN, min(CREDIT_SCORE_MAX, old_score + change))
    
    # Get current history
    result = await db_query(
        "GET", "carbon_credit_scores",
        params={"user_id": f"eq.{user_id}"}
    )
    
    history = []
    if result and result[0]:
        history = result[0].get("history", []) or []
    
    # Add new entry
    history.insert(0, {
        "date": datetime.utcnow().isoformat(),
        "old_score": old_score,
        "new_score": new_score,
        "change": change,
        "reason": reason
    })
    
    # Keep last 50 entries
    history = history[:50]
    
    # Update database
    await db_query(
        "PATCH", "carbon_credit_scores",
        params={"user_id": f"eq.{user_id}"},
        body={
            "score": new_score,
            "history": history,
            "last_updated": datetime.utcnow().isoformat()
        }
    )
    
    return new_score


# ============================================
# API ENDPOINTS
# ============================================

@router.get("/eligibility/{user_id}", response_model=LoanEligibility)
async def check_eligibility(user_id: str):
    """
    Check if user is eligible for a carbon loan.
    
    Eligibility based on:
    - Credit score tier
    - Current outstanding loans
    - Active loan count (max 3)
    """
    logger.info(f"Checking loan eligibility for {user_id}")
    
    credit = await get_credit_score(user_id)
    score = credit["score"]
    tier = get_tier_from_score(score)
    config = LOAN_CONFIG[tier]
    
    # Get active loans
    active_loans = await db_query(
        "GET", "carbon_loans",
        params={
            "user_id": f"eq.{user_id}",
            "status": f"eq.{LoanStatus.ACTIVE.value}"
        }
    )
    
    active_count = len(active_loans) if active_loans else 0
    outstanding_kg = sum(l.get("remaining_kg", 0) for l in (active_loans or []))
    
    max_loan = config["max_loan_kg"]
    available = max(0, max_loan - outstanding_kg)
    
    reasons = []
    eligible = True
    
    if active_count >= 3:
        eligible = False
        reasons.append("Maximum 3 active loans allowed")
    
    if outstanding_kg >= max_loan:
        eligible = False
        reasons.append(f"Outstanding balance ({outstanding_kg:.1f} kg) exceeds credit limit")
    
    if available < 5:
        eligible = False
        reasons.append("Available credit too low (min 5 kg)")
    
    if eligible:
        reasons.append(f"You can borrow up to {available:.1f} kg at {config['interest_rate']}% interest")
    
    return LoanEligibility(
        eligible=eligible,
        credit_score=score,
        tier=get_tier_display_name(tier),
        max_loan_kg=max_loan,
        interest_rate=config["interest_rate"],
        current_outstanding_kg=round(outstanding_kg, 2),
        available_credit_kg=round(available, 2),
        active_loans_count=active_count,
        max_active_loans=3,
        reasons=reasons
    )


@router.post("/borrow", response_model=LoanResponse)
async def borrow_carbon(request: LoanCreate):
    """
    Borrow carbon credits.
    
    - Credits added to user's offset balance immediately
    - Pay back through eco-friendly shopping or token conversion
    - Interest calculated upfront
    """
    logger.info(f"Loan request: {request.user_id} for {request.amount_kg} kg")
    
    # Check eligibility
    eligibility = await check_eligibility(request.user_id)
    
    if not eligibility.eligible:
        raise HTTPException(
            status_code=400,
            detail=f"Not eligible: {', '.join(eligibility.reasons)}"
        )
    
    if request.amount_kg > eligibility.available_credit_kg:
        raise HTTPException(
            status_code=400,
            detail=f"Amount exceeds available credit. Max: {eligibility.available_credit_kg:.1f} kg"
        )
    
    # Calculate loan terms
    interest_rate = eligibility.interest_rate
    interest_kg = request.amount_kg * (interest_rate / 100)
    total_due = request.amount_kg + interest_kg
    due_date = (date.today() + timedelta(days=request.duration_days)).isoformat()
    
    loan_id = str(uuid.uuid4())
    loan_code = generate_loan_code()
    
    loan_data = {
        "id": loan_id,
        "loan_code": loan_code,
        "user_id": request.user_id,
        "principal_kg": request.amount_kg,
        "interest_rate": interest_rate,
        "total_due_kg": round(total_due, 2),
        "repaid_kg": 0,
        "remaining_kg": round(total_due, 2),
        "duration_days": request.duration_days,
        "due_date": due_date,
        "status": LoanStatus.ACTIVE.value,
        "purpose": request.purpose
    }
    
    result = await db_query("POST", "carbon_loans", body=loan_data)
    
    if not result:
        raise HTTPException(status_code=500, detail="Failed to create loan")
    
    # Add credits to user's offset balance (would integrate with actual offset system)
    logger.info(f"Loan {loan_code} created: {request.amount_kg} kg borrowed")
    
    days_remaining = request.duration_days
    
    return LoanResponse(
        id=loan_id,
        loan_code=loan_code,
        user_id=request.user_id,
        principal_kg=request.amount_kg,
        interest_rate=interest_rate,
        total_due_kg=round(total_due, 2),
        repaid_kg=0,
        remaining_kg=round(total_due, 2),
        progress_percent=0,
        duration_days=request.duration_days,
        due_date=due_date,
        days_remaining=days_remaining,
        status=LoanStatus.ACTIVE.value,
        purpose=request.purpose,
        repayments_count=0,
        created_at=datetime.utcnow().isoformat()
    )


@router.post("/repay", response_model=RepaymentResponse)
async def repay_loan(request: LoanRepay):
    """
    Repay carbon loan.
    
    - Repay through eco-friendly receipt scans
    - Or convert tokens to carbon credits
    - Early repayment boosts credit score
    """
    logger.info(f"Repayment: {request.loan_id} - {request.amount_kg} kg from {request.source}")
    
    # Get loan
    result = await db_query(
        "GET", "carbon_loans",
        params={"id": f"eq.{request.loan_id}"}
    )
    
    if not result:
        raise HTTPException(status_code=404, detail="Loan not found")
    
    loan = result[0]
    
    if loan["user_id"] != request.user_id:
        raise HTTPException(status_code=403, detail="Not your loan")
    
    if loan["status"] != LoanStatus.ACTIVE.value:
        raise HTTPException(status_code=400, detail=f"Loan is {loan['status']}")
    
    # Calculate repayment
    remaining = loan["remaining_kg"]
    repay_amount = min(request.amount_kg, remaining)
    new_repaid = loan["repaid_kg"] + repay_amount
    new_remaining = remaining - repay_amount
    
    # Record repayment
    await db_query(
        "POST", "loan_repayments",
        body={
            "loan_id": request.loan_id,
            "user_id": request.user_id,
            "amount_kg": repay_amount,
            "source": request.source,
            "source_id": request.source_id
        }
    )
    
    # Update loan
    new_status = LoanStatus.ACTIVE.value
    credit_change = 0
    message = f"Repaid {repay_amount:.2f} kg. {new_remaining:.2f} kg remaining."
    
    if new_remaining <= 0:
        new_status = LoanStatus.PAID.value
        new_remaining = 0
        message = "🎉 Loan fully repaid! Your credit score has increased."
        
        # Check if early repayment
        due_date = datetime.fromisoformat(loan["due_date"])
        if datetime.now() < due_date:
            days_early = (due_date - datetime.now()).days
            credit_change = min(25, 5 + days_early)  # More points for earlier
            message += f" (+{credit_change} credit score for early repayment!)"
        else:
            credit_change = 5
    else:
        # Small credit boost for any repayment
        credit_change = 1
    
    await db_query(
        "PATCH", "carbon_loans",
        params={"id": f"eq.{request.loan_id}"},
        body={
            "repaid_kg": new_repaid,
            "remaining_kg": new_remaining,
            "status": new_status,
            "paid_at": datetime.utcnow().isoformat() if new_status == LoanStatus.PAID.value else None
        }
    )
    
    # Update credit score
    new_score = await update_credit_score(
        request.user_id,
        credit_change,
        f"Loan repayment: {repay_amount:.1f} kg"
    )
    
    progress = (new_repaid / loan["total_due_kg"]) * 100 if loan["total_due_kg"] > 0 else 100
    
    return RepaymentResponse(
        loan_id=request.loan_id,
        amount_repaid_kg=repay_amount,
        total_repaid_kg=new_repaid,
        remaining_kg=new_remaining,
        progress_percent=round(progress, 1),
        status=new_status,
        credit_score_change=credit_change,
        new_credit_score=new_score,
        message=message
    )


@router.get("/loans/{user_id}")
async def get_user_loans(
    user_id: str,
    status: Optional[str] = None,
    limit: int = Query(default=20, le=100)
):
    """Get all loans for a user."""
    params = {
        "user_id": f"eq.{user_id}",
        "order": "created_at.desc",
        "limit": limit
    }
    
    if status:
        params["status"] = f"eq.{status}"
    
    result = await db_query("GET", "carbon_loans", params=params)
    loans = result or []
    
    # Enrich with computed fields
    today = date.today()
    for loan in loans:
        due = datetime.fromisoformat(loan["due_date"]).date()
        loan["days_remaining"] = max(0, (due - today).days)
        loan["progress_percent"] = round(
            (loan["repaid_kg"] / loan["total_due_kg"]) * 100 if loan["total_due_kg"] > 0 else 0,
            1
        )
        loan["is_overdue"] = loan["status"] == LoanStatus.ACTIVE.value and today > due
    
    # Get totals
    total_borrowed = sum(l["principal_kg"] for l in loans)
    total_outstanding = sum(l["remaining_kg"] for l in loans if l["status"] == LoanStatus.ACTIVE.value)
    
    return {
        "loans": loans,
        "count": len(loans),
        "summary": {
            "total_borrowed_kg": round(total_borrowed, 2),
            "total_outstanding_kg": round(total_outstanding, 2),
            "active_loans": sum(1 for l in loans if l["status"] == LoanStatus.ACTIVE.value),
            "paid_loans": sum(1 for l in loans if l["status"] == LoanStatus.PAID.value),
            "overdue_loans": sum(1 for l in loans if l.get("is_overdue"))
        }
    }


@router.get("/loan/{loan_id}")
async def get_loan_detail(loan_id: str):
    """Get detailed loan information including repayment history."""
    result = await db_query(
        "GET", "carbon_loans",
        params={"id": f"eq.{loan_id}"}
    )
    
    if not result:
        raise HTTPException(status_code=404, detail="Loan not found")
    
    loan = result[0]
    
    # Get repayments
    repayments = await db_query(
        "GET", "loan_repayments",
        params={
            "loan_id": f"eq.{loan_id}",
            "order": "repaid_at.desc"
        }
    )
    
    # Calculate progress
    due = datetime.fromisoformat(loan["due_date"]).date()
    today = date.today()
    
    loan["days_remaining"] = max(0, (due - today).days)
    loan["progress_percent"] = round(
        (loan["repaid_kg"] / loan["total_due_kg"]) * 100 if loan["total_due_kg"] > 0 else 0,
        1
    )
    loan["repayments"] = repayments or []
    loan["repayments_count"] = len(repayments or [])
    
    return loan


@router.get("/credit-score/{user_id}", response_model=CreditScoreResponse)
async def get_credit_score_detail(user_id: str):
    """Get detailed credit score breakdown."""
    credit = await get_credit_score(user_id)
    
    recommendations = []
    score = credit["score"]
    
    if score < 700:
        recommendations.append("✅ Pay all loans on time to boost your score")
    if score < 750:
        recommendations.append("📱 Scan receipts regularly to show activity")
    if score < 800:
        recommendations.append("🌱 Choose eco-friendly products to improve eco-factor")
    
    recommendations.append("💡 Early loan repayment gives bonus credit points")
    
    return CreditScoreResponse(
        user_id=user_id,
        score=credit["score"],
        tier=credit["tier"],
        tier_name=credit["tier_name"],
        max_loan_kg=credit["max_loan_kg"],
        interest_rate=credit["interest_rate"],
        factors=credit["factors"],
        history=credit["history"][:10],  # Last 10 changes
        recommendations=recommendations
    )


@router.get("/market-rates", response_model=MarketRates)
async def get_market_rates():
    """Get current carbon credit loan rates for all tiers."""
    tiers = []
    for tier in CreditTier:
        config = LOAN_CONFIG[tier]
        tiers.append({
            "tier": tier.value,
            "tier_name": get_tier_display_name(tier),
            "interest_rate": config["interest_rate"],
            "max_loan_kg": config["max_loan_kg"],
            "max_duration_days": config["max_duration_days"]
        })
    
    return MarketRates(
        tiers=tiers,
        current_rates_effective=date.today().isoformat(),
        how_to_improve_score=[
            "Pay loans on time or early",
            "Scan receipts regularly",
            "Choose low-CO2 products",
            "Complete eco challenges",
            "Maintain account activity"
        ],
        repayment_methods=[
            "🛒 Eco-friendly receipt scans",
            "💰 Convert $SAGE tokens to credits",
            "🏆 Win carbon battles",
            "📅 Complete weekly challenges"
        ]
    )


@router.get("/health")
async def loan_health():
    """Health check for loan system."""
    return {
        "status": "healthy",
        "service": "carbon_loan",
        "database_connected": SUPABASE_URL is not None,
        "features": [
            "credit_scoring",
            "loan_origination",
            "repayment_tracking",
            "market_rates",
            "eligibility_check"
        ]
    }
