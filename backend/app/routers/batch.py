import csv
import io
import json
import time
from typing import List

import pandas as pd
from fastapi import APIRouter, File, HTTPException, UploadFile, status

from ..db import db_session, serialize_json
from ..schemas import (
    BatchOptimizeReceipt,
    BatchOptimizeResult,
    GenericMessage,
    OptimizeRequest,
)
from ..services.optimization_service import optimize_receipt

router = APIRouter()


def _parse_json_payload(data: bytes) -> List[BatchOptimizeReceipt]:
    try:
        decoded = json.loads(data.decode("utf-8"))
    except json.JSONDecodeError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid JSON: {exc}",
        ) from exc

    if isinstance(decoded, dict):
        decoded = [decoded]
    if not isinstance(decoded, list):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="JSON payload must be an object or list of objects",
        )

    return [BatchOptimizeReceipt.model_validate(obj) for obj in decoded]


def _parse_csv_payload(data: bytes) -> List[BatchOptimizeReceipt]:
    """
    Expected CSV schema:
    receipt_id,name,quantity,price,category_id,weight_kg,target_reduction,budget_tolerance,diet_type
    """
    text = data.decode("utf-8")
    df = pd.read_csv(io.StringIO(text))
    required_cols = {"receipt_id", "name", "quantity", "price"}
    missing = required_cols - set(df.columns)
    if missing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Missing CSV columns: {', '.join(sorted(missing))}",
        )

    receipts: List[BatchOptimizeReceipt] = []
    for rid, group in df.groupby("receipt_id"):
        items = []
        for _, row in group.iterrows():
            items.append(
                {
                    "name": row["name"],
                    "quantity": float(row.get("quantity", 1.0)),
                    "price": float(row.get("price", 0.0)),
                    "category_id": row.get("category_id") or None,
                    "weight_kg": float(row.get("weight_kg", 1.0)),
                }
            )
        receipt = BatchOptimizeReceipt(
            receipt_id=str(rid),
            items=items,
            target_reduction=float(group["target_reduction"].iloc[0])
            if "target_reduction" in group.columns
            else 0.2,
            budget_tolerance=float(group["budget_tolerance"].iloc[0])
            if "budget_tolerance" in group.columns
            else 0.02,
            diet_type=str(group["diet_type"].iloc[0])
            if "diet_type" in group.columns
            else "omnivore",
        )
        receipts.append(receipt)

    return receipts


@router.post(
    "",
    response_model=List[BatchOptimizeResult],
    responses={400: {"model": GenericMessage}},
    summary="Batch optimize many receipts via JSON or CSV upload",
)
async def batch_optimize(file: UploadFile = File(...)) -> List[BatchOptimizeResult]:
    """
    Accept JSON or CSV with multiple receipts, run optimization for each, and persist runs.
    """
    data = await file.read()
    content_type = file.content_type or ""
    filename_lower = (file.filename or "").lower()

    if "json" in content_type or filename_lower.endswith(".json"):
        receipts = _parse_json_payload(data)
    elif "csv" in content_type or filename_lower.endswith(".csv"):
        receipts = _parse_csv_payload(data)
    else:
        # Try CSV sniffing as a last resort
        try:
            csv.Sniffer().sniff(data.decode("utf-8").splitlines()[0])
            receipts = _parse_csv_payload(data)
        except Exception as exc:  # noqa: BLE001
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Unsupported file type; please upload JSON or CSV",
            ) from exc

    results: List[BatchOptimizeResult] = []
    with db_session() as conn:
        for receipt in receipts:
            start = time.time()
            try:
                req = OptimizeRequest(
                    receipt_items=receipt.items,
                    target_reduction=receipt.target_reduction,
                    budget_tolerance=receipt.budget_tolerance,
                    diet_type=receipt.diet_type,
                )
                resp = optimize_receipt(req)
                success = True
                message = None
            except Exception as exc:  # noqa: BLE001
                resp = None
                success = False
                message = str(exc)

            runtime_ms = int((time.time() - start) * 1000)

            if resp is not None:
                before_metrics = resp.baseline.model_dump()
                after_metrics = resp.optimized.model_dump()
                run_id = f"batch_{receipt.receipt_id}_{int(start * 1000)}"

                conn.execute(
                    """
                    INSERT OR REPLACE INTO receipts (id, upload_date, raw_text, items_json, baseline_json, optimized_json)
                    VALUES (?, ?, ?, ?, ?, ?)
                    """,
                    (
                        receipt.receipt_id,
                        None,
                        "",
                        serialize_json(
                            [item.model_dump() for item in req.receipt_items]
                        ),
                        serialize_json(before_metrics),
                        serialize_json(after_metrics),
                    ),
                )
                conn.execute(
                    """
                    INSERT OR REPLACE INTO optimization_runs
                        (run_id, receipt_id, target_reduction, budget_tolerance, solver_status,
                         before_metrics_json, after_metrics_json, runtime_ms)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        run_id,
                        receipt.receipt_id,
                        req.target_reduction,
                        req.budget_tolerance,
                        resp.solver_status,
                        serialize_json(before_metrics),
                        serialize_json(after_metrics),
                        runtime_ms,
                    ),
                )

            results.append(
                BatchOptimizeResult(
                    receipt_id=receipt.receipt_id,
                    success=success,
                    message=message,
                    details=resp,
                )
            )

    return results


