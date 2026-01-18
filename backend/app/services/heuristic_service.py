from typing import List, Dict, Tuple
from copy import deepcopy

from app.core.logging import get_logger
from app.utils.cost_calc import compute_totals

logger = get_logger(__name__)

def greedy_optimize(
    receipt_items: List[Dict],
    co2_data: Dict[str, Dict],
    target_reduction: float,
    budget_tolerance: float,
    diet_type: str = None
) -> Tuple[Dict, Dict, List[Dict]]:
    logger.info(f"Greedy heuristic started: {len(receipt_items)} items, target={target_reduction}")
    if not receipt_items:
        return {"total_cost": 0.0, "total_co2": 0.0}, {"total_cost": 0.0, "total_co2": 0.0}, []

    # defensive copy
    items = deepcopy(receipt_items)

    baseline = compute_totals(items)
    baseline_cost = baseline["total_cost"]
    baseline_co2 = baseline["total_co2"]

    # helper to compute impact ratio
    def impact_ratio(it: Dict) -> float:
        price = float(it.get("price", 0.0) or 0.0)
        co2 = float(it.get("co2", 0.0) or 0.0)
        # Avoid division by zero: if price is zero use a large value so these are high priority
        if price <= 0:
            return co2 / 0.01 if co2 > 0 else 0.0
        return co2 / price

    # Sort items descending by impact
    prioritized = sorted(items, key=impact_ratio, reverse=True)

    optimized_items = deepcopy(items)
    swaps = []

    current_cost = baseline_cost
    current_co2 = baseline_co2

    for orig in prioritized:
        # Stop early if target already reached
        if current_co2 <= baseline_co2 * (1 - target_reduction):
            break

        qty = float(orig.get("quantity", 1.0) or 1.0)
        cat = orig.get("category")

        # Find candidate substitutes in co2_data with same category preference OR broadly lower co2
        candidates = []
        for k, v in co2_data.items():
            # optional diet check if co2_data provides diet info (skip if conflicting)
            if diet_type and v.get("diet") and isinstance(v.get("diet"), list):
                if diet_type not in v.get("diet", []):
                    continue
            # prefer same category id or same human-readable category if available
            if v.get("category_id") == cat or v.get("category") == cat or k == cat:
                candidates.append((k, v))
        # fallback: allow any category but pick lower co2
        if not candidates:
            candidates = [(k, v) for k, v in co2_data.items()]

        # Choose the candidate with lowest co2_per_kg
        candidates = sorted(candidates, key=lambda kv: kv[1].get("co2_per_kg", 1e9))
        replaced = False

        for cand_id, cand in candidates:
            cand_co2 = float(cand.get("co2_per_kg", 0.0) or 0.0)
            cand_price = float(cand.get("typical_price", 0.0) or 0.0)

            # compute deltas if we swapped this entire item to candidate
            prev_co2_total = orig.get("co2", 0.0) * qty
            new_co2_total = cand_co2 * qty
            delta_co2 = prev_co2_total - new_co2_total

            prev_cost_total = orig.get("price", 0.0) * qty
            new_cost_total = cand_price * qty
            # Check if swap keeps budget within tolerance
            new_total_cost = current_cost - prev_cost_total + new_cost_total
            if abs(new_total_cost - baseline_cost) > baseline_cost * budget_tolerance:
                # budget violated, skip
                continue

            # Accept swap only if it reduces CO2
            if delta_co2 <= 0:
                continue

            # Apply swap: update optimized_items (replace by matching name or index)
            # Find first matching item in optimized_items by name & category & price (best-effort)
            applied = False
            for j, oitem in enumerate(optimized_items):
                if oitem.get("name") == orig.get("name") and float(oitem.get("quantity", 1)) == qty:
                    new_item = dict(oitem)
                    new_item["co2"] = cand_co2
                    new_item["price"] = cand_price
                    new_item["category"] = cand.get("category_id", cand_id)
                    new_item["substituted_with"] = cand_id
                    optimized_items[j] = new_item
                    applied = True
                    break

            if not applied:
                # best-effort: replace the first identical category item
                for j, oitem in enumerate(optimized_items):
                    if oitem.get("category") == orig.get("category"):
                        new_item = dict(oitem)
                        new_item["co2"] = cand_co2
                        new_item["price"] = cand_price
                        new_item["category"] = cand.get("category_id", cand_id)
                        new_item["substituted_with"] = cand_id
                        optimized_items[j] = new_item
                        applied = True
                        break

            if applied:
                swaps.append({
                    "item": orig.get("name"),
                    "from_co2": round(orig.get("co2", 0.0), 3),
                    "to_co2": round(cand_co2, 3),
                    "from_price": round(orig.get("price", 0.0), 2),
                    "to_price": round(cand_price, 2),
                    "candidate_id": cand_id
                })

                # update running metrics
                current_cost = new_total_cost
                current_co2 = current_co2 - delta_co2
                replaced = True
                break

        # continue to next item

    optimized_metrics = compute_totals(optimized_items)

    if abs(optimized_metrics["total_cost"] - baseline_cost) > baseline_cost * budget_tolerance:
        logger.warning("Greedy heuristic violated budget tolerance, returning baseline")
        return baseline, baseline, []

    logger.info(f"Greedy heuristic completed: {len(swaps)} swaps, CO2 reduction: {baseline['total_co2'] - optimized_metrics['total_co2']:.2f}")
    return baseline, optimized_metrics, swaps
