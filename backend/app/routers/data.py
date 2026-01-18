from typing import List

from fastapi import APIRouter, HTTPException, status, Depends
from sqlalchemy.orm import Session

from app.core.logging import get_logger
from app.db import get_db
from app.models.sql import CO2Data, AliasMap
from app.schemas import AliasCreateRequest, AliasListResponse, AliasRow, CO2ListResponse, CO2Row

router = APIRouter()
logger = get_logger(__name__)


@router.get(
    "/co2",
    response_model=CO2ListResponse,
    summary="List CO2 intensity reference data",
    description="Get all CO2 intensity values for food categories"
)
async def list_co2_data(db: Session = Depends(get_db)) -> CO2ListResponse:
    logger.info("Fetching CO2 data")
    try:
        co2_records = db.query(CO2Data).order_by(CO2Data.category_id).all()
        data = [
            CO2Row(
                category_id=record.category_id,
                name=record.name,
                co2_per_kg=record.co2_per_kg,
                source=record.source,
                uncertainty=record.uncertainty,
                cuisine_json=record.cuisine_json,
                typical_price=record.typical_price
            )
            for record in co2_records
        ]
        logger.info(f"Retrieved {len(data)} CO2 records")
        return CO2ListResponse(data=data)
    except Exception as e:
        logger.error(f"Failed to fetch CO2 data: {str(e)}", exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to retrieve CO2 data"
        )


@router.get(
    "/aliases",
    response_model=AliasListResponse,
    summary="List brand/category alias mappings",
    description="Get all brand-to-category alias mappings"
)
async def list_aliases(db: Session = Depends(get_db)) -> AliasListResponse:
    logger.info("Fetching alias mappings")
    try:
        alias_records = db.query(AliasMap).order_by(AliasMap.brand_string).all()
        aliases = [
            AliasRow(
                brand_string=record.brand_string,
                category_id=record.category_id,
                confidence=record.confidence,
                user_verified=record.user_verified
            )
            for record in alias_records
        ]
        logger.info(f"Retrieved {len(aliases)} alias mappings")
        return AliasListResponse(aliases=aliases)
    except Exception as e:
        logger.error(f"Failed to fetch aliases: {str(e)}", exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to retrieve alias mappings"
        )


@router.post(
    "/aliases",
    response_model=AliasRow,
    status_code=status.HTTP_201_CREATED,
    summary="Create or update an alias mapping",
    description="Add a new brand-to-category mapping or update existing one"
)
async def upsert_alias(
    payload: AliasCreateRequest,
    db: Session = Depends(get_db)
) -> AliasRow:
    logger.info(f"Upserting alias: {payload.brand_string} -> {payload.category_id}")
    
    try:
        existing = db.query(AliasMap).filter(
            AliasMap.brand_string == payload.brand_string
        ).first()
        
        if existing:
            existing.category_id = payload.category_id
            existing.confidence = payload.confidence
            existing.user_verified = payload.user_verified
            alias_record = existing
            logger.info(f"Updated existing alias: {payload.brand_string}")
        else:
            alias_record = AliasMap(
                brand_string=payload.brand_string,
                category_id=payload.category_id,
                confidence=payload.confidence,
                user_verified=payload.user_verified
            )
            db.add(alias_record)
            logger.info(f"Created new alias: {payload.brand_string}")
        
        db.commit()
        db.refresh(alias_record)
        
        return AliasRow(
            brand_string=alias_record.brand_string,
            category_id=alias_record.category_id,
            confidence=alias_record.confidence,
            user_verified=alias_record.user_verified
        )
    except Exception as e:
        db.rollback()
        logger.error(f"Failed to upsert alias: {str(e)}", exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to save alias mapping"
        )

