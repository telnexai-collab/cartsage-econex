from typing import List, Dict, Tuple


def compute_totals(items: List[Dict]) -> Dict:
    """
    Compute total cost and total CO2 for a list of items.

    Expected item shape:
      {
        "name": str,
        "quantity": number,
        "price": number,   # price per unit (same unit used across items)
        "co2": number,     # co2 per unit (same unit used across items)
        "category": str
      }

    Returns:
      {
        "total_cost": float,
        "total_co2": float
      }
    """
    total_cost = 0.0
    total_co2 = 0.0

    for it in items:
        try:
            qty = float(it.get("quantity", 1.0) or 1.0)
            price = float(it.get("price", 0.0) or 0.0)
            co2 = float(it.get("co2", 0.0) or 0.0)
        except (ValueError, TypeError):
            # Defensive fallback for malformed entries
            qty, price, co2 = 1.0, 0.0, 0.0

        total_cost += price * qty
        total_co2 += co2 * qty

    return {
        "total_cost": round(total_cost, 2),
        "total_co2": round(total_co2, 3)
    }


def compute_deltas(before: Dict, after: Dict) -> Dict:
    """
    Compute deltas between two metric dictionaries produced by compute_totals.
    Returns cost_delta, co2_delta and % reduction in CO2 relative to before.
    """
    before_cost = float(before.get("total_cost", 0.0) or 0.0)
    after_cost = float(after.get("total_cost", 0.0) or 0.0)

    before_co2 = float(before.get("total_co2", 0.0) or 0.0)
    after_co2 = float(after.get("total_co2", 0.0) or 0.0)

    cost_delta = round(after_cost - before_cost, 2)
    co2_delta = round(after_co2 - before_co2, 3)

    co2_reduction_percent = 0.0
    if before_co2 > 0:
        co2_reduction_percent = round(((before_co2 - after_co2) / before_co2) * 100.0, 2)

    return {
        "cost_delta": cost_delta,
        "co2_delta": co2_delta,
        "co2_reduction_percent": co2_reduction_percent
    }
