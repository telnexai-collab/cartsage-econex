import time
import uuid
from datetime import datetime

from fastapi import APIRouter, HTTPException, status, Depends
from sqlalchemy.orm import Session

from app.core.logging import get_logger
from app.db import get_db
from app.models.sql import Receipt, OptimizationRun
from app.schemas import GenericMessage, OptimizeRequest, OptimizeResponse
from app.services.optimization_service import optimize_receipt

router = APIRouter()
logger = get_logger(__name__)


@router.post(
    "",
    response_model=OptimizeResponse,
    responses={400: {"model": GenericMessage}},
    summary="Run optimization for a single receipt",
    description="Optimize a receipt to minimize CO2 while maintaining cost neutrality"
)
async def optimize_endpoint(
    payload: OptimizeRequest,
    db: Session = Depends(get_db)
) -> OptimizeResponse:
    logger.info(f"Optimization request: target={payload.target_reduction}, budget={payload.budget_tolerance}")
    
    if not payload.receipt_items:
        logger.warning("Empty receipt_items in optimization request")
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="receipt_items must not be empty",
        )

    start = time.time()
    try:
        result = optimize_receipt(payload)
        runtime_ms = int((time.time() - start) * 1000)
        logger.info(f"Optimization completed in {runtime_ms}ms, status={result.solver_status}")
    except ValueError as exc:
        logger.error(f"Optimization validation error: {str(exc)}")
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)
        ) from exc
    except Exception as exc:
        logger.error(f"Optimization failed: {str(exc)}", exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Optimization processing failed"
        ) from exc

    run_id = str(uuid.uuid4())
    receipt_id = f"opt_{run_id[:12]}"

    before_metrics = result.baseline.model_dump()
    after_metrics = result.optimized.model_dump()

    try:
        receipt = Receipt(
            id=receipt_id,
            upload_date=datetime.utcnow(),
            raw_text="",
            items_json=[item.model_dump() for item in payload.receipt_items],
            baseline_json=before_metrics,
            optimized_json=after_metrics
        )
        db.add(receipt)

        opt_run = OptimizationRun(
            run_id=run_id,
            receipt_id=receipt_id,
            target_reduction=payload.target_reduction,
            budget_tolerance=payload.budget_tolerance,
            solver_status=result.solver_status,
            before_metrics_json=before_metrics,
            after_metrics_json=after_metrics,
            swaps_json=[swap.model_dump() for swap in result.swaps],
            runtime_ms=runtime_ms,
            used_heuristic=1 if result.used_heuristic else 0
        )
        db.add(opt_run)
        db.commit()
        logger.info(f"Optimization run {run_id} saved to database")
    except Exception as e:
        db.rollback()
        logger.error(f"Failed to save optimization run: {str(e)}", exc_info=True)

    return result

