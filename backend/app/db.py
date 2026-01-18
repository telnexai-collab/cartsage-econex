from typing import Generator

from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, Session, declarative_base

from app.core.config import settings

# Create engine
# connect_args={"check_same_thread": False} is needed only for SQLite.
connect_args = {}
if "sqlite" in settings.DATABASE_URL:
    connect_args["check_same_thread"] = False

engine = create_engine(
    settings.DATABASE_URL,
    connect_args=connect_args,
    pool_pre_ping=True
)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

Base = declarative_base()

def get_db() -> Generator[Session, None, None]:
    """
    Dependency to get a DB session.
    """
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

def init_db() -> None:
    """
    Initialize the database (create tables).
    Gracefully skips if direct connection fails (app still works via Supabase REST API).
    """
    try:
        # Import all models here to ensure they are registered with Base
        from app.models import sql  # noqa
        Base.metadata.create_all(bind=engine)
    except Exception as e:
        print(f"⚠️  Direct DB connection failed (using Supabase REST API instead): {e}")
        # App will still work - most APIs use Supabase REST, not direct SQL


from contextlib import contextmanager
import json

@contextmanager
def db_session():
    """
    Context manager for raw database connections (for batch operations).
    """
    db = SessionLocal()
    try:
        yield db
        db.commit()
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


def serialize_json(obj) -> str:
    """
    Serialize an object to JSON string.
    """
    return json.dumps(obj, default=str)
