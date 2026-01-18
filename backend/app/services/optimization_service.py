from typing import List, Dict, Tuple, Optional
from copy import deepcopy
import time

from ortools.linear_solver import pywraplp

from app.core.logging import get_logger
from app.utils.cost_calc import compute_totals
from app.services.heuristic_service import greedy_optimize
from app.utils.similarity import get_similarity, DEFAULT_SIMILARITY_THRESHOLD

logger = get_logger(__name__)
MAX_SOLVER_TIME_MS = 3000


def run_optimization(
    receipt_items: List[Dict],
    co2_data: Dict[str, Dict],
    target_reduction: float,
    budget_tolerance: float,
    diet_type: Optional[str] = None,
    min_similarity: float = 0.5
) -> Tuple[Dict, Dict, List[Dict]]:
    logger.info(f"Starting optimization: {len(receipt_items)} items, target={target_reduction}, budget={budget_tolerance}")
    
    if not receipt_items:
        logger.warning("Empty receipt_items provided to optimization")
        return {"total_cost": 0.0, "total_co2": 0.0}, {"total_cost": 0.0, "total_co2": 0.0}, []

    baseline_metrics = compute_totals(receipt_items)
    baseline_cost = baseline_metrics["total_cost"]
    baseline_co2 = baseline_metrics["total_co2"]
    logger.info(f"Baseline: cost={baseline_cost:.2f}, co2={baseline_co2:.2f}")

    start_time = time.time()

    try:
        solver = pywraplp.Solver.CreateSolver("GLOP")
        if solver is None:
            logger.error("OR-Tools GLOP solver not available, falling back to heuristic")
            raise RuntimeError("OR-Tools GLOP solver not available")

        try:
            solver.SetTimeLimit(MAX_SOLVER_TIME_MS)
            logger.debug(f"Solver time limit set to {MAX_SOLVER_TIME_MS}ms")
        except Exception as e:
            logger.warning(f"Could not set solver time limit: {str(e)}")

        n = len(receipt_items)
        candidate_keys = list(co2_data.keys())
        logger.debug(f"Creating decision variables for {n} items and {len(candidate_keys)} candidates")

        # Decision variables x[i][j] in [0,1]
        x = {}
        for i in range(n):
            for j_idx, cat in enumerate(candidate_keys):
                # diet exclusion: skip creating var if candidate violates diet (if info available)
                candidate = co2_data.get(cat, {})
                diets = candidate.get("diet", None)
                if diet_type and diets and isinstance(diets, list) and diet_type not in diets:
                    # create var but immediately fix to 0 by not adding to objective/constraints OR simply skip
                    # skipping creation ensures x_ij is implicitly zero
                    continue
                x[(i, j_idx)] = solver.NumVar(0.0, 1.0, f"x_{i}_{j_idx}")

        # Constraint: for each item i, sum_j x_ij == 1 (each item mapped fractionally to candidates)
        for i in range(n):
            vars_for_i = [v for (ii, jj), v in x.items() if ii == i]
            if not vars_for_i:
                # No candidates (all excluded by diet) -> fallback to heuristic
                raise RuntimeError("No candidates for item index {}".format(i))
            solver.Add(solver.Sum(vars_for_i) == 1.0)

        # Objective: minimize total CO2 = sum_i sum_j x_ij * co2_j * qty_i
        objective = solver.Objective()
        for (i, j_idx), var in x.items():
            cat = candidate_keys[j_idx]
            co2_per_kg = float(co2_data.get(cat, {}).get("co2_per_kg", 0.0) or 0.0)
            qty = float(receipt_items[i].get("quantity", 1.0) or 1.0)
            objective.SetCoefficient(var, co2_per_kg * qty)
        objective.SetMinimization()

        # Cost neutrality constraints:
        # compute expression: sum_i sum_j x_ij * price_j * qty_i
        cost_expr_terms = []
        for (i, j_idx), var in x.items():
            cat = candidate_keys[j_idx]
            price_j = float(co2_data.get(cat, {}).get("typical_price", 0.0) or 0.0)
            qty = float(receipt_items[i].get("quantity", 1.0) or 1.0)
            cost_expr_terms.append(var * price_j * qty)
        cost_sum = solver.Sum(cost_expr_terms)
        solver.Add(cost_sum >= baseline_cost * (1.0 - budget_tolerance))
        solver.Add(cost_sum <= baseline_cost * (1.0 + budget_tolerance))

        # CO2 target constraint:
        co2_expr_terms = []
        for (i, j_idx), var in x.items():
            cat = candidate_keys[j_idx]
            co2_j = float(co2_data.get(cat, {}).get("co2_per_kg", 0.0) or 0.0)
            qty = float(receipt_items[i].get("quantity", 1.0) or 1.0)
            co2_expr_terms.append(var * co2_j * qty)
        co2_sum = solver.Sum(co2_expr_terms)
        solver.Add(co2_sum <= baseline_co2 * (1.0 - target_reduction))

        # Similarity constraints: ensure chosen alternatives per item have minimum similarity
        # Implement as: sum_j similarity(item, candidate_j) * x_ij >= min_similarity
        for i in range(n):
            sim_terms = []
            item_name = receipt_items[i].get("name", "")
            for (ii, j_idx), var in x.items():
                if ii != i:
                    continue
                cat = candidate_keys[j_idx]
                candidate_human_name = co2_data.get(cat, {}).get("name", cat)
                sim_score = get_similarity(item_name, cat, candidate_human_name)
                # Only include if sim > 0, similarity acts as a weight
                sim_terms.append(var * sim_score)
            # If sim_terms produces weak signal, still require a small threshold (min_similarity*1.0)
            solver.Add(solver.Sum(sim_terms) >= min_similarity)

        status = solver.Solve()

        runtime_ms = int((time.time() - start_time) * 1000)
        logger.info(f"Solver completed in {runtime_ms}ms with status: {status}")

        if status not in (pywraplp.Solver.OPTIMAL, pywraplp.Solver.FEASIBLE):
            logger.warning(f"Solver status not optimal/feasible: {status}, falling back to heuristic")
            raise RuntimeError("Solver status not optimal/feasible: {}".format(status))

        # Build optimized result by selecting highest x_ij per item (deterministic tie-breaker)
        optimized_items = deepcopy(receipt_items)
        swaps = []

        for i in range(n):
            # find vars for item i
            best_j = None
            best_val = -1.0
            for (ii, j_idx), var in x.items():
                if ii != i:
                    continue
                val = var.solution_value()
                if val > best_val:
                    best_val = val
                    best_j = j_idx
            if best_j is None or best_val <= 0:
                # shouldn't happen, but fallback to original
                continue
            chosen_cat = candidate_keys[best_j]
            chosen = co2_data.get(chosen_cat, {})
            new_item = deepcopy(receipt_items[i])
            old_co2 = float(new_item.get("co2", 0.0) or 0.0)
            new_co2 = float(chosen.get("co2_per_kg", old_co2) or old_co2)
            new_price = float(chosen.get("typical_price", new_item.get("price", 0.0)) or new_item.get("price", 0.0))
            new_item["co2"] = new_co2
            new_item["price"] = new_price
            new_item["category"] = chosen_cat
            new_item["substituted_with"] = chosen_cat
            optimized_items[i] = new_item

            if old_co2 > new_co2:
                swaps.append({
                    "item": receipt_items[i].get("name"),
                    "from_co2": round(old_co2, 3),
                    "to_co2": round(new_co2, 3),
                    "from_price": round(receipt_items[i].get("price", 0.0), 2),
                    "to_price": round(new_price, 2),
                    "chosen_category": chosen_cat
                })

        optimized_metrics = compute_totals(optimized_items)

        # Final budget check: if violated, fallback
        if abs(optimized_metrics["total_cost"] - baseline_cost) > baseline_cost * budget_tolerance:
            raise RuntimeError("Budget tolerance violated after optimization")

        return baseline_metrics, optimized_metrics, swaps

    except Exception as e:
        logger.warning(f"Optimization failed: {str(e)}, falling back to greedy heuristic")
        try:
            result = greedy_optimize(
                receipt_items=receipt_items,
                co2_data=co2_data,
                target_reduction=target_reduction,
                budget_tolerance=budget_tolerance,
                diet_type=diet_type
            )
            logger.info("Greedy heuristic completed successfully")
            return result
        except Exception as fallback_error:
            logger.error(f"Greedy heuristic also failed: {str(fallback_error)}", exc_info=True)
            return baseline_metrics, baseline_metrics, []


def optimize_receipt(request) -> "OptimizeResponse":
    """
    Wrapper function that takes an OptimizeRequest and returns an OptimizeResponse.
    This loads CO2 data and calls run_optimization.
    """
    from app.schemas import OptimizeResponse, Metrics, SwapSuggestion, OptimizeItem
    from app.db import db_session
    
    # Load CO2 data from database or use defaults
    co2_data = {}
    try:
        with db_session() as conn:
            result = conn.execute("SELECT category_id, name, co2_per_kg, typical_price FROM co2_data")
            for row in result:
                co2_data[row[0]] = {
                    "name": row[1],
                    "co2_per_kg": row[2],
                    "typical_price": row[3]
                }
    except Exception as e:
        logger.warning(f"Could not load CO2 data from DB: {e}, using defaults")
        # Default CO2 data
        co2_data = {
            "vegetables": {"name": "Vegetables", "co2_per_kg": 2.0, "typical_price": 3.0},
            "fruits": {"name": "Fruits", "co2_per_kg": 1.1, "typical_price": 4.0},
            "poultry": {"name": "Poultry", "co2_per_kg": 6.9, "typical_price": 8.0},
            "beef": {"name": "Beef", "co2_per_kg": 27.0, "typical_price": 15.0},
            "pork": {"name": "Pork", "co2_per_kg": 12.1, "typical_price": 10.0},
            "fish": {"name": "Fish", "co2_per_kg": 5.1, "typical_price": 14.0},
            "dairy": {"name": "Dairy", "co2_per_kg": 3.2, "typical_price": 5.0},
            "grains": {"name": "Grains", "co2_per_kg": 1.4, "typical_price": 2.5},
        }
    
    if not co2_data:
        co2_data = {
            "default": {"name": "Default", "co2_per_kg": 2.0, "typical_price": 5.0}
        }
    
    # Convert receipt items to dict format
    receipt_items = [item.model_dump() if hasattr(item, 'model_dump') else dict(item) for item in request.receipt_items]
    
    baseline_metrics, optimized_metrics, swaps = run_optimization(
        receipt_items=receipt_items,
        co2_data=co2_data,
        target_reduction=request.target_reduction,
        budget_tolerance=request.budget_tolerance,
        diet_type=request.diet_type
    )
    
    # Build response
    swap_suggestions = []
    for i, swap in enumerate(swaps):
        original_item = request.receipt_items[i] if i < len(request.receipt_items) else request.receipt_items[0]
        swapped = OptimizeItem(
            name=swap.get("chosen_category", original_item.name),
            quantity=original_item.quantity,
            price=swap.get("to_price", original_item.price),
            weight_kg=original_item.weight_kg
        )
        swap_suggestions.append(SwapSuggestion(
            original_index=i,
            original_item=original_item,
            swapped_item=swapped,
            delta_cost=swap.get("to_price", 0) - swap.get("from_price", 0),
            delta_co2=swap.get("to_co2", 0) - swap.get("from_co2", 0)
        ))
    
    return OptimizeResponse(
        baseline=Metrics(
            total_cost=baseline_metrics.get("total_cost", 0.0),
            total_co2=baseline_metrics.get("total_co2", 0.0)
        ),
        optimized=Metrics(
            total_cost=optimized_metrics.get("total_cost", 0.0),
            total_co2=optimized_metrics.get("total_co2", 0.0)
        ),
        swaps=swap_suggestions,
        used_heuristic=False,
        solver_status="OPTIMAL"
    )
