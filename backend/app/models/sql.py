from datetime import datetime
from sqlalchemy import Column, String, Float, Integer, Text, DateTime, JSON
from sqlalchemy.sql import func

from app.db import Base


class Receipt(Base):
    __tablename__ = "receipts"

    id = Column(String, primary_key=True, index=True)
    upload_date = Column(DateTime, default=func.now(), nullable=False)
    raw_text = Column(Text, nullable=True)
    items_json = Column(JSON, nullable=True)
    baseline_json = Column(JSON, nullable=True)
    optimized_json = Column(JSON, nullable=True)
    created_at = Column(DateTime, default=func.now(), nullable=False)
    updated_at = Column(DateTime, default=func.now(), onupdate=func.now(), nullable=False)


class AliasMap(Base):
    __tablename__ = "alias_map"

    brand_string = Column(String, primary_key=True, index=True)
    category_id = Column(String, nullable=False, index=True)
    confidence = Column(Float, default=1.0)
    user_verified = Column(Integer, default=0)
    created_at = Column(DateTime, default=func.now(), nullable=False)
    updated_at = Column(DateTime, default=func.now(), onupdate=func.now(), nullable=False)


class CO2Data(Base):
    __tablename__ = "co2_data"

    category_id = Column(String, primary_key=True, index=True)
    name = Column(String, nullable=False)
    co2_per_kg = Column(Float, nullable=False)
    source = Column(String, nullable=True)
    uncertainty = Column(Float, nullable=True)
    cuisine_json = Column(JSON, nullable=True)
    typical_price = Column(Float, nullable=True)
    diet_tags = Column(JSON, nullable=True)
    created_at = Column(DateTime, default=func.now(), nullable=False)
    updated_at = Column(DateTime, default=func.now(), onupdate=func.now(), nullable=False)


class OptimizationRun(Base):
    __tablename__ = "optimization_runs"

    run_id = Column(String, primary_key=True, index=True)
    receipt_id = Column(String, nullable=True, index=True)
    target_reduction = Column(Float, nullable=False)
    budget_tolerance = Column(Float, nullable=False)
    solver_status = Column(String, nullable=False)
    before_metrics_json = Column(JSON, nullable=True)
    after_metrics_json = Column(JSON, nullable=True)
    swaps_json = Column(JSON, nullable=True)
    runtime_ms = Column(Integer, nullable=True)
    used_heuristic = Column(Integer, default=0)
    created_at = Column(DateTime, default=func.now(), nullable=False)
