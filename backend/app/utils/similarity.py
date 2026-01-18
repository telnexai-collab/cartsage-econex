from difflib import SequenceMatcher
from typing import Optional

# similarity threshold used elsewhere; keep configurable if routers pass different values
DEFAULT_SIMILARITY_THRESHOLD = 0.5


def _string_similarity(a: str, b: str) -> float:
    """Normalized string similarity in [0,1] using SequenceMatcher."""
    if not a or not b:
        return 0.0
    try:
        return float(SequenceMatcher(None, a.lower(), b.lower()).ratio())
    except Exception:
        return 0.0


def get_similarity(item_name: str, category_id: str, candidate_name: Optional[str] = None) -> float:
    """
    Return a similarity score in [0,1] between the item and a candidate category.

    - If category_id equals candidate_name (exact categorical match), returns 1.0
    - Otherwise uses fuzzy string matching between item_name and candidate_name
      (candidate_name may be the human-readable name of the category)
    """
    if not item_name:
        return 0.0

    if candidate_name is None:
        # if no candidate human name provided, fall back to comparing item_name with category_id
        return _string_similarity(item_name, category_id)

    if category_id.strip().lower() == candidate_name.strip().lower():
        return 1.0

    # primary signal: category_id equality
    cat_match = 1.0 if category_id.strip().lower() == candidate_name.strip().lower() else 0.0
    str_sim = _string_similarity(item_name, candidate_name)

    # Weighted combination: prefer exact category match, otherwise rely on string similarity
    # If category matches, return 1.0 immediately
    if cat_match >= 1.0:
        return 1.0

    return max(str_sim, 0.0)
