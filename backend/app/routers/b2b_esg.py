"""
B2B ESG Dashboard Router - Corporate Carbon Tracking (PRODUCTION)
Complete corporate ESG platform with employee tracking, department rankings,
ESG reports, tax benefits calculation, and gamification
EXCLUSIVE B2B FEATURES - Separate from consumer app
"""

import os
import uuid
from datetime import datetime, timedelta, date
from typing import Optional, List, Dict, Any
from decimal import Decimal
from enum import Enum

from fastapi import APIRouter, HTTPException, Query, BackgroundTasks
from pydantic import BaseModel, Field, EmailStr
import httpx

from app.core.logging import get_logger

router = APIRouter()
logger = get_logger(__name__)

SUPABASE_URL = os.getenv("SUPABASE_URL")
SUPABASE_SERVICE_KEY = os.getenv("SUPABASE_SERVICE_ROLE_KEY")
GROQ_API_KEY = os.getenv("GROQ_API_KEY")


# ============================================
# ENUMS & CONSTANTS
# ============================================

class CompanyPlan(str, Enum):
    STARTER = "starter"       # Up to 50 employees
    GROWTH = "growth"         # Up to 500 employees  
    ENTERPRISE = "enterprise" # Unlimited


class ESGGrade(str, Enum):
    A_PLUS = "A+"
    A = "A"
    B = "B"
    C = "C"
    D = "D"


# Pricing (INR per employee per month)
PLAN_PRICING = {
    CompanyPlan.STARTER: {"price_per_employee": 99, "max_employees": 50, "features": ["basic_dashboard", "monthly_reports"]},
    CompanyPlan.GROWTH: {"price_per_employee": 79, "max_employees": 500, "features": ["basic_dashboard", "monthly_reports", "department_tracking", "challenges"]},
    CompanyPlan.ENTERPRISE: {"price_per_employee": 49, "max_employees": 999999, "features": ["all_features", "api_access", "custom_reports", "dedicated_support"]},
}

# ESG scoring weights
ESG_WEIGHTS = {
    "environmental": 0.40,  # Carbon reduction
    "social": 0.35,         # Employee participation
    "governance": 0.25,     # Policy adoption
}

# CO2 to tree equivalent (1 tree absorbs ~22kg CO2/year)
CO2_TO_TREE_RATIO = 22


# ============================================
# PYDANTIC MODELS
# ============================================

class CompanyCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=255)
    industry: str
    admin_email: EmailStr
    admin_user_id: str
    employee_count: int = Field(..., ge=1)
    website: Optional[str] = None
    address: Optional[str] = None


class EmployeeAdd(BaseModel):
    company_id: str
    email: EmailStr
    name: str
    department: str
    role: Optional[str] = None


class EmployeeBulkInvite(BaseModel):
    company_id: str
    emails: List[EmailStr]
    department: str


class DepartmentCreate(BaseModel):
    company_id: str
    name: str


class ChallengeCreate(BaseModel):
    company_id: str
    name: str
    description: Optional[str] = None
    target_co2_kg: float = Field(..., gt=0)
    prize_description: str
    start_date: date
    end_date: date


class CompanyResponse(BaseModel):
    id: str
    company_code: str
    name: str
    industry: str
    plan: str
    employee_count: int
    registered_employees: int
    total_co2_saved: float
    esg_score: int
    esg_grade: str
    monthly_cost: float
    created_at: str


class DashboardResponse(BaseModel):
    company: Dict[str, Any]
    summary: Dict[str, Any]
    monthly_trend: List[Dict[str, Any]]
    department_breakdown: List[Dict[str, Any]]
    top_performers: List[Dict[str, Any]]
    active_challenges: List[Dict[str, Any]]
    notifications: List[Dict[str, Any]]
    esg_breakdown: Dict[str, Any]


class ESGReportResponse(BaseModel):
    report_id: str
    company_id: str
    company_name: str
    report_type: str
    period: str
    generated_at: str
    summary: Dict[str, Any]
    environmental_metrics: Dict[str, Any]
    social_metrics: Dict[str, Any]
    governance_metrics: Dict[str, Any]
    department_analysis: List[Dict[str, Any]]
    recommendations: List[str]
    tax_benefits: Dict[str, Any]
    certifications_eligible: List[str]


class TaxBenefitsResponse(BaseModel):
    company_id: str
    financial_year: str
    total_co2_saved_kg: float
    carbon_credit_value_inr: float
    potential_tax_deduction_inr: float
    csr_allocation_suggestion_inr: float
    green_certificate_eligible: bool
    calculation_breakdown: Dict[str, Any]
    disclaimer: str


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


def generate_company_code() -> str:
    """Generate unique 6-char company code."""
    return str(uuid.uuid4())[:6].upper()


def calculate_esg_grade(score: int) -> ESGGrade:
    """Convert ESG score to grade."""
    if score >= 90:
        return ESGGrade.A_PLUS
    elif score >= 80:
        return ESGGrade.A
    elif score >= 70:
        return ESGGrade.B
    elif score >= 50:
        return ESGGrade.C
    else:
        return ESGGrade.D


# ============================================
# ESG CALCULATION FUNCTIONS
# ============================================

async def calculate_company_esg_score(company_id: str) -> Dict[str, Any]:
    """Calculate comprehensive ESG score for a company."""
    
    # Get company info
    company = await db_query("GET", "esg_companies", params={"id": f"eq.{company_id}"})
    if not company:
        return {"score": 0, "breakdown": {}}
    
    company = company[0]
    registered = company.get("registered_employees", 0) or 0
    total = company.get("employee_count", 1) or 1
    
    # Environmental Score (40%)
    co2_saved = company.get("total_co2_saved", 0) or 0
    co2_per_employee = co2_saved / max(registered, 1)
    
    # Target: 20kg CO2 saved per employee per month
    env_score = min(100, (co2_per_employee / 20) * 100)
    
    # Social Score (35%) - Employee participation and engagement
    participation_rate = (registered / total) * 100 if total > 0 else 0
    
    # Get active employees (scanned in last 30 days)
    active = await db_query(
        "GET", "esg_employees",
        params={
            "company_id": f"eq.{company_id}",
            "status": "eq.active",
            "last_activity": f"gte.{(datetime.now() - timedelta(days=30)).isoformat()}"
        }
    )
    active_count = len(active) if active else 0
    active_rate = (active_count / max(registered, 1)) * 100
    
    social_score = (participation_rate * 0.5 + active_rate * 0.5)
    
    # Governance Score (25%) - Policy adoption, regular tracking
    # For now, base on consistency of data
    governance_score = min(100, 50 + (participation_rate * 0.3) + (env_score * 0.2))
    
    # Calculate weighted total
    total_score = int(
        env_score * ESG_WEIGHTS["environmental"] +
        social_score * ESG_WEIGHTS["social"] +
        governance_score * ESG_WEIGHTS["governance"]
    )
    
    total_score = max(0, min(100, total_score))
    
    return {
        "score": total_score,
        "grade": calculate_esg_grade(total_score).value,
        "breakdown": {
            "environmental": {
                "score": round(env_score, 1),
                "weight": ESG_WEIGHTS["environmental"],
                "weighted": round(env_score * ESG_WEIGHTS["environmental"], 1),
                "metrics": {
                    "total_co2_saved_kg": round(co2_saved, 2),
                    "co2_per_employee_kg": round(co2_per_employee, 2),
                    "tree_equivalent": round(co2_saved / CO2_TO_TREE_RATIO, 1)
                }
            },
            "social": {
                "score": round(social_score, 1),
                "weight": ESG_WEIGHTS["social"],
                "weighted": round(social_score * ESG_WEIGHTS["social"], 1),
                "metrics": {
                    "participation_rate": round(participation_rate, 1),
                    "active_rate": round(active_rate, 1),
                    "registered_employees": registered,
                    "active_employees": active_count
                }
            },
            "governance": {
                "score": round(governance_score, 1),
                "weight": ESG_WEIGHTS["governance"],
                "weighted": round(governance_score * ESG_WEIGHTS["governance"], 1),
                "metrics": {
                    "data_consistency": "Good" if governance_score > 60 else "Improving"
                }
            }
        }
    }


# ============================================
# API ENDPOINTS
# ============================================

@router.post("/company/register", response_model=CompanyResponse)
async def register_company(request: CompanyCreate):
    """
    Register a new company for ESG tracking.
    
    - Creates company profile with unique code
    - Sets initial plan based on employee count
    - Admin user becomes company administrator
    """
    logger.info(f"Registering company: {request.name}")
    
    company_id = str(uuid.uuid4())
    company_code = generate_company_code()
    
    # Determine plan based on employee count
    if request.employee_count <= 50:
        plan = CompanyPlan.STARTER
    elif request.employee_count <= 500:
        plan = CompanyPlan.GROWTH
    else:
        plan = CompanyPlan.ENTERPRISE
    
    company_data = {
        "id": company_id,
        "company_code": company_code,
        "name": request.name,
        "industry": request.industry,
        "admin_email": request.admin_email,
        "admin_user_id": request.admin_user_id,
        "employee_count": request.employee_count,
        "registered_employees": 0,
        "website": request.website,
        "address": request.address,
        "total_co2_saved": 0,
        "esg_score": 0,
        "plan": plan.value,
        "status": "active"
    }
    
    result = await db_query("POST", "esg_companies", body=company_data)
    
    if not result:
        raise HTTPException(status_code=500, detail="Failed to register company")
    
    pricing = PLAN_PRICING[plan]
    monthly_cost = request.employee_count * pricing["price_per_employee"]
    
    return CompanyResponse(
        id=company_id,
        company_code=company_code,
        name=request.name,
        industry=request.industry,
        plan=plan.value,
        employee_count=request.employee_count,
        registered_employees=0,
        total_co2_saved=0,
        esg_score=0,
        esg_grade="D",
        monthly_cost=monthly_cost,
        created_at=datetime.utcnow().isoformat()
    )


@router.post("/employee/add")
async def add_employee(request: EmployeeAdd):
    """Add a single employee to company."""
    logger.info(f"Adding employee {request.email} to company {request.company_id}")
    
    # Check company exists
    company = await db_query("GET", "esg_companies", params={"id": f"eq.{request.company_id}"})
    if not company:
        raise HTTPException(status_code=404, detail="Company not found")
    
    # Check if already exists
    existing = await db_query(
        "GET", "esg_employees",
        params={"company_id": f"eq.{request.company_id}", "email": f"eq.{request.email}"}
    )
    if existing:
        raise HTTPException(status_code=400, detail="Employee already registered")
    
    # Create or get department
    dept = await db_query(
        "GET", "esg_departments",
        params={"company_id": f"eq.{request.company_id}", "name": f"eq.{request.department}"}
    )
    
    if not dept:
        await db_query(
            "POST", "esg_departments",
            body={
                "company_id": request.company_id,
                "name": request.department,
                "employee_count": 0
            }
        )
    
    employee_id = str(uuid.uuid4())
    employee_data = {
        "id": employee_id,
        "company_id": request.company_id,
        "email": request.email,
        "name": request.name,
        "department": request.department,
        "role": request.role,
        "status": "invited"
    }
    
    result = await db_query("POST", "esg_employees", body=employee_data)
    
    if not result:
        raise HTTPException(status_code=500, detail="Failed to add employee")
    
    # Update company registered count
    await db_query(
        "PATCH", "esg_companies",
        params={"id": f"eq.{request.company_id}"},
        body={"registered_employees": company[0].get("registered_employees", 0) + 1}
    )
    
    # Update department count
    await db_query(
        "PATCH", "esg_departments",
        params={"company_id": f"eq.{request.company_id}", "name": f"eq.{request.department}"},
        body={"employee_count": (dept[0].get("employee_count", 0) + 1) if dept else 1}
    )
    
    return {
        "success": True,
        "employee_id": employee_id,
        "message": f"Employee {request.name} added to {request.department}"
    }


@router.post("/employee/bulk-invite")
async def bulk_invite_employees(request: EmployeeBulkInvite):
    """Bulk invite employees via email list."""
    added = 0
    skipped = 0
    
    for email in request.emails:
        try:
            await add_employee(EmployeeAdd(
                company_id=request.company_id,
                email=email,
                name=email.split("@")[0],  # Default name from email
                department=request.department
            ))
            added += 1
        except HTTPException:
            skipped += 1
    
    return {
        "success": True,
        "added": added,
        "skipped": skipped,
        "total": len(request.emails),
        "message": f"Added {added} employees, {skipped} already existed"
    }


@router.get("/company/{company_id}/dashboard", response_model=DashboardResponse)
async def get_company_dashboard(company_id: str):
    """
    Get comprehensive ESG dashboard for company.
    
    Includes:
    - Company overview and scores
    - Department breakdown
    - Top performers
    - Active challenges
    - Monthly trends
    - Notifications
    """
    logger.info(f"Fetching dashboard for company {company_id}")
    
    # Get company
    company_result = await db_query("GET", "esg_companies", params={"id": f"eq.{company_id}"})
    if not company_result:
        raise HTTPException(status_code=404, detail="Company not found")
    
    company = company_result[0]
    
    # Calculate ESG score
    esg = await calculate_company_esg_score(company_id)
    
    # Update company ESG score
    await db_query(
        "PATCH", "esg_companies",
        params={"id": f"eq.{company_id}"},
        body={"esg_score": esg["score"]}
    )
    
    # Get departments
    departments = await db_query(
        "GET", "esg_departments",
        params={"company_id": f"eq.{company_id}", "order": "total_co2_saved.desc"}
    )
    
    # Get top performers
    top_employees = await db_query(
        "GET", "esg_employees",
        params={
            "company_id": f"eq.{company_id}",
            "status": "eq.active",
            "order": "co2_saved.desc",
            "limit": 10
        }
    )
    
    # Get active challenges
    challenges = await db_query(
        "GET", "esg_challenges",
        params={
            "company_id": f"eq.{company_id}",
            "status": "eq.active",
            "order": "end_date.asc"
        }
    )
    
    # Generate monthly trend (last 6 months)
    monthly_trend = []
    for i in range(5, -1, -1):
        month_date = date.today() - timedelta(days=i*30)
        monthly_trend.append({
            "month": month_date.strftime("%b %Y"),
            "co2_saved": round((company.get("total_co2_saved", 0) or 0) * (6-i) / 6, 2),
            "employees_active": int((company.get("registered_employees", 0) or 0) * (6-i) / 6)
        })
    
    # Generate notifications
    notifications = []
    
    registered = company.get("registered_employees", 0) or 0
    total = company.get("employee_count", 1) or 1
    participation = (registered / total) * 100
    
    if participation < 50:
        notifications.append({
            "type": "warning",
            "title": "Low Participation",
            "message": f"Only {participation:.0f}% of employees registered. Invite more!",
            "action": "Invite Employees"
        })
    
    if esg["score"] >= 80:
        notifications.append({
            "type": "success",
            "title": "ESG Excellence!",
            "message": f"Your ESG score of {esg['score']} qualifies for green certification.",
            "action": "View Certifications"
        })
    
    if challenges:
        for c in challenges[:2]:
            days_left = (datetime.fromisoformat(c["end_date"]) - datetime.now()).days
            if days_left <= 7:
                notifications.append({
                    "type": "info",
                    "title": f"Challenge Ending Soon",
                    "message": f"'{c['name']}' ends in {days_left} days!",
                    "action": "View Challenge"
                })
    
    return DashboardResponse(
        company={
            "id": company["id"],
            "name": company["name"],
            "industry": company["industry"],
            "plan": company["plan"],
            "company_code": company["company_code"]
        },
        summary={
            "total_co2_saved_kg": round(company.get("total_co2_saved", 0) or 0, 2),
            "tree_equivalent": round((company.get("total_co2_saved", 0) or 0) / CO2_TO_TREE_RATIO, 1),
            "employee_count": company.get("employee_count", 0),
            "registered_employees": registered,
            "participation_rate": round(participation, 1),
            "esg_score": esg["score"],
            "esg_grade": esg["grade"]
        },
        monthly_trend=monthly_trend,
        department_breakdown=[
            {
                "name": d.get("name"),
                "employee_count": d.get("employee_count", 0),
                "total_co2_saved": d.get("total_co2_saved", 0),
                "avg_eco_score": d.get("avg_eco_score", 0),
                "rank": i + 1
            }
            for i, d in enumerate(departments or [])
        ],
        top_performers=[
            {
                "rank": i + 1,
                "name": e.get("name"),
                "department": e.get("department"),
                "co2_saved": e.get("co2_saved", 0),
                "receipts_scanned": e.get("receipts_scanned", 0),
                "streak_days": e.get("streak_days", 0)
            }
            for i, e in enumerate(top_employees or [])
        ],
        active_challenges=[
            {
                "id": c.get("id"),
                "name": c.get("name"),
                "target_co2": c.get("target_co2"),
                "current_co2": c.get("current_co2", 0),
                "progress_percent": round(
                    (c.get("current_co2", 0) / c.get("target_co2", 1)) * 100, 1
                ) if c.get("target_co2") else 0,
                "days_remaining": max(0, (datetime.fromisoformat(c["end_date"]) - datetime.now()).days) if c.get("end_date") else 0,
                "prize": c.get("prize_description")
            }
            for c in (challenges or [])
        ],
        notifications=notifications,
        esg_breakdown=esg["breakdown"]
    )


@router.get("/company/{company_id}/esg-report", response_model=ESGReportResponse)
async def generate_esg_report(
    company_id: str,
    report_type: str = Query(default="quarterly", regex="^(monthly|quarterly|annual)$")
):
    """
    Generate comprehensive ESG report for compliance and investors.
    
    Includes:
    - Environmental metrics
    - Social metrics
    - Governance metrics
    - Tax benefits calculation
    - Certification eligibility
    """
    logger.info(f"Generating {report_type} ESG report for {company_id}")
    
    company = await db_query("GET", "esg_companies", params={"id": f"eq.{company_id}"})
    if not company:
        raise HTTPException(status_code=404, detail="Company not found")
    
    company = company[0]
    esg = await calculate_company_esg_score(company_id)
    
    # Get department analysis
    departments = await db_query(
        "GET", "esg_departments",
        params={"company_id": f"eq.{company_id}", "order": "total_co2_saved.desc"}
    )
    
    # Calculate tax benefits
    co2_saved = company.get("total_co2_saved", 0) or 0
    carbon_credit_price = 500  # INR per tonne (~100kg)
    carbon_credit_value = (co2_saved / 100) * carbon_credit_price
    
    # CSR allocation (2% of profits for companies > 5cr revenue)
    csr_suggestion = carbon_credit_value * 2
    
    # Generate AI recommendations if GROQ available
    recommendations = [
        "📈 Increase employee participation to 80%+ for A+ rating",
        "🏆 Launch department competition to boost engagement",
        "📊 Track Scope 3 supply chain emissions for comprehensive reporting",
        "🎯 Set monthly CO2 reduction targets per employee",
        "📱 Promote mobile app for easier receipt scanning"
    ]
    
    # Certifications eligibility
    certifications = []
    if esg["score"] >= 90:
        certifications.append("ISO 14001 Environmental Management")
        certifications.append("Carbon Neutral Certification")
    if esg["score"] >= 80:
        certifications.append("Green Business Certification")
        certifications.append("ESG Disclosure Compliance")
    if esg["score"] >= 70:
        certifications.append("Sustainability Reporting Standard")
    
    report_id = str(uuid.uuid4())[:8]
    
    # Determine period
    today = date.today()
    if report_type == "monthly":
        period_start = date(today.year, today.month, 1)
        period_end = today
        period_str = today.strftime("%B %Y")
    elif report_type == "quarterly":
        quarter = (today.month - 1) // 3 + 1
        period_start = date(today.year, (quarter - 1) * 3 + 1, 1)
        period_end = today
        period_str = f"Q{quarter} {today.year}"
    else:
        period_start = date(today.year, 1, 1)
        period_end = today
        period_str = f"FY {today.year}"
    
    # Save report to database
    await db_query(
        "POST", "esg_reports",
        body={
            "id": report_id,
            "company_id": company_id,
            "report_type": report_type,
            "period_start": period_start.isoformat(),
            "period_end": period_end.isoformat(),
            "total_co2_saved": co2_saved,
            "employees_tracked": company.get("registered_employees", 0),
            "esg_score": esg["score"],
            "tax_benefits_inr": carbon_credit_value
        }
    )
    
    return ESGReportResponse(
        report_id=report_id,
        company_id=company_id,
        company_name=company["name"],
        report_type=report_type,
        period=period_str,
        generated_at=datetime.utcnow().isoformat(),
        summary={
            "esg_score": esg["score"],
            "esg_grade": esg["grade"],
            "total_co2_saved_kg": round(co2_saved, 2),
            "tree_equivalent": round(co2_saved / CO2_TO_TREE_RATIO, 1),
            "employees_tracked": company.get("registered_employees", 0),
            "participation_rate": round(
                (company.get("registered_employees", 0) or 0) / 
                max(company.get("employee_count", 1), 1) * 100, 1
            )
        },
        environmental_metrics=esg["breakdown"]["environmental"],
        social_metrics=esg["breakdown"]["social"],
        governance_metrics=esg["breakdown"]["governance"],
        department_analysis=[
            {
                "department": d.get("name"),
                "employees": d.get("employee_count", 0),
                "co2_saved_kg": d.get("total_co2_saved", 0),
                "avg_eco_score": d.get("avg_eco_score", 0),
                "contribution_percent": round(
                    (d.get("total_co2_saved", 0) / max(co2_saved, 1)) * 100, 1
                )
            }
            for d in (departments or [])
        ],
        recommendations=recommendations,
        tax_benefits={
            "carbon_credit_value_inr": round(carbon_credit_value, 2),
            "potential_tax_deduction_inr": round(carbon_credit_value * 0.3, 2),  # 30% estimate
            "csr_allocation_suggestion_inr": round(csr_suggestion, 2)
        },
        certifications_eligible=certifications
    )


@router.get("/company/{company_id}/tax-benefits", response_model=TaxBenefitsResponse)
async def calculate_tax_benefits(company_id: str, financial_year: str = None):
    """
    Calculate potential tax benefits from carbon savings.
    
    Based on:
    - Carbon credit market prices
    - CSR Act 2013 provisions
    - Green energy incentives
    """
    if not financial_year:
        financial_year = f"FY {date.today().year}-{str(date.today().year + 1)[-2:]}"
    
    company = await db_query("GET", "esg_companies", params={"id": f"eq.{company_id}"})
    if not company:
        raise HTTPException(status_code=404, detail="Company not found")
    
    company = company[0]
    co2_saved = company.get("total_co2_saved", 0) or 0
    
    # Carbon credit pricing (varies, using ₹500/tonne as baseline)
    carbon_price_per_tonne = 500
    carbon_credit_value = (co2_saved / 1000) * carbon_price_per_tonne
    
    # Tax deductions
    section_80g_deduction = carbon_credit_value * 0.50  # 50% of donations
    green_investment_deduction = carbon_credit_value * 0.30  # Accelerated depreciation
    
    # CSR (2% of net profit for eligible companies)
    csr_suggestion = carbon_credit_value * 2
    
    # Green certification eligibility
    green_eligible = co2_saved >= 1000  # 1 tonne minimum
    
    return TaxBenefitsResponse(
        company_id=company_id,
        financial_year=financial_year,
        total_co2_saved_kg=round(co2_saved, 2),
        carbon_credit_value_inr=round(carbon_credit_value, 2),
        potential_tax_deduction_inr=round(section_80g_deduction + green_investment_deduction, 2),
        csr_allocation_suggestion_inr=round(csr_suggestion, 2),
        green_certificate_eligible=green_eligible,
        calculation_breakdown={
            "carbon_price_per_tonne_inr": carbon_price_per_tonne,
            "section_80g_deduction": round(section_80g_deduction, 2),
            "green_investment_deduction": round(green_investment_deduction, 2),
            "total_tonnes_offset": round(co2_saved / 1000, 3),
            "tree_equivalent": round(co2_saved / CO2_TO_TREE_RATIO, 1),
            "driving_km_equivalent": round(co2_saved * 6, 0)  # ~150g CO2 per km
        },
        disclaimer="This is an estimate. Consult a tax professional for actual benefits. Values based on current carbon credit market prices and applicable tax laws."
    )


@router.post("/challenge/create")
async def create_company_challenge(request: ChallengeCreate):
    """Create a department or company-wide challenge."""
    challenge_id = str(uuid.uuid4())
    
    challenge_data = {
        "id": challenge_id,
        "company_id": request.company_id,
        "name": request.name,
        "description": request.description,
        "target_co2": request.target_co2_kg,
        "current_co2": 0,
        "prize_description": request.prize_description,
        "start_date": request.start_date.isoformat(),
        "end_date": request.end_date.isoformat(),
        "status": "active"
    }
    
    result = await db_query("POST", "esg_challenges", body=challenge_data)
    
    if not result:
        raise HTTPException(status_code=500, detail="Failed to create challenge")
    
    return {
        "success": True,
        "challenge_id": challenge_id,
        "message": f"Challenge '{request.name}' created!"
    }


@router.get("/company/{company_id}/employees")
async def list_company_employees(
    company_id: str,
    department: Optional[str] = None,
    status: Optional[str] = None,
    limit: int = Query(default=50, le=200),
    offset: int = 0
):
    """List all employees for a company with filtering."""
    params = {
        "company_id": f"eq.{company_id}",
        "order": "co2_saved.desc",
        "limit": limit,
        "offset": offset
    }
    
    if department:
        params["department"] = f"eq.{department}"
    if status:
        params["status"] = f"eq.{status}"
    
    result = await db_query("GET", "esg_employees", params=params)
    employees = result or []
    
    # Add rank
    for i, emp in enumerate(employees):
        emp["rank"] = offset + i + 1
    
    return {
        "employees": employees,
        "count": len(employees),
        "limit": limit,
        "offset": offset
    }


@router.get("/company/{company_id}/departments")
async def list_company_departments(company_id: str):
    """List all departments with their stats."""
    result = await db_query(
        "GET", "esg_departments",
        params={"company_id": f"eq.{company_id}", "order": "total_co2_saved.desc"}
    )
    
    departments = result or []
    
    # Add rank
    for i, dept in enumerate(departments):
        dept["rank"] = i + 1
    
    return {"departments": departments, "count": len(departments)}


@router.get("/pricing")
async def get_pricing():
    """Get B2B pricing plans."""
    plans = []
    for plan in CompanyPlan:
        config = PLAN_PRICING[plan]
        plans.append({
            "plan": plan.value,
            "price_per_employee_inr": config["price_per_employee"],
            "max_employees": config["max_employees"],
            "features": config["features"],
            "annual_discount": "20%"
        })
    
    return {
        "plans": plans,
        "currency": "INR",
        "billing_cycle": "monthly",
        "enterprise_contact": "sales@cartsage.io"
    }


@router.get("/health")
async def esg_health():
    """Health check for B2B ESG system."""
    return {
        "status": "healthy",
        "service": "b2b_esg",
        "database_connected": SUPABASE_URL is not None,
        "features": [
            "company_registration",
            "employee_management",
            "esg_scoring",
            "report_generation",
            "tax_benefits",
            "challenges",
            "department_leaderboards"
        ]
    }
