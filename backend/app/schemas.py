from typing import Any, Dict, List, Optional

from pydantic import BaseModel, Field, field_validator


class OCRLine(BaseModel):
    raw: str
    name: str
    quantity: float | None = None
    price: float | None = None


class OptimizeItem(BaseModel):
    name: str
    quantity: float = 1.0
    price: float = 0.0
    category_id: Optional[str] = None
    weight_kg: float = Field(1.0, description="Approximate product weight in kg")

    @field_validator("quantity", "weight_kg")
    @classmethod
    def non_negative(cls, v: float) -> float:
        if v < 0:
            raise ValueError("must be non-negative")
        return v


class OptimizeRequest(BaseModel):
    receipt_items: List[OptimizeItem]
    target_reduction: float = Field(
        0.2,
        description="Target fractional CO2 reduction vs baseline, e.g. 0.2 for 20%",
        ge=0.0,
        le=0.9,
    )
    budget_tolerance: float = Field(
        0.02,
        description="Allowed fractional deviation from baseline cost, e.g. 0.02 for ±2%",
        ge=0.0,
        le=0.5,
    )
    diet_type: str = Field(
        "omnivore",
        description="Diet profile, e.g. omnivore / vegetarian / vegan",
    )


class Metrics(BaseModel):
    total_cost: float
    total_co2: float


class SwapSuggestion(BaseModel):
    original_index: int
    original_item: OptimizeItem
    swapped_item: OptimizeItem
    delta_cost: float
    delta_co2: float


class OptimizeResponse(BaseModel):
    baseline: Metrics
    optimized: Metrics
    swaps: List[SwapSuggestion]
    used_heuristic: bool = False
    solver_status: str


class BatchOptimizeReceipt(BaseModel):
    receipt_id: str
    items: List[OptimizeItem]
    target_reduction: float = 0.2
    budget_tolerance: float = 0.02
    diet_type: str = "omnivore"


class BatchOptimizeResult(BaseModel):
    receipt_id: str
    success: bool
    message: Optional[str] = None
    details: Optional[OptimizeResponse] = None


class CO2Row(BaseModel):
    category_id: str
    name: str
    co2_per_kg: float
    source: str | None = None
    uncertainty: float | None = None
    cuisine_json: str | None = None
    typical_price: float | None = None


class AliasRow(BaseModel):
    brand_string: str
    category_id: str
    confidence: float = 1.0
    user_verified: int = 0


class AliasCreateRequest(BaseModel):
    brand_string: str
    category_id: str
    confidence: float = 1.0
    user_verified: int = 1


class AliasListResponse(BaseModel):
    aliases: List[AliasRow]


class CO2ListResponse(BaseModel):
    data: List[CO2Row]


class GenericMessage(BaseModel):
    message: str
    extra: Dict[str, Any] | None = None


