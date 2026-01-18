from contextlib import asynccontextmanager
from fastapi import FastAPI, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.exceptions import RequestValidationError
from sqlalchemy.exc import SQLAlchemyError

from app.core.config import settings
from app.core.logging import setup_logging, get_logger
from app.db import init_db
from app.routers import (
    ocr, optimize, batch, data, voice, chat, solana, receipts, challenges,
    meal_planner, achievements, nft, shopping_list, voice_scan, calendar, groups, comparison, tokens, marketplace,
    whatsapp, blinks, payments, phone_verify, elevenlabs,
    solana_deep, openrouter_deep, gemini_deep,
    prediction_game, carbon_battle, carbon_loan, b2b_esg, carbon_inheritance,
    auto_tracker, ml_engine, solana_devnet
)

logger = get_logger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    setup_logging()
    logger.info("Starting CartSage Backend API")
    logger.info(f"Database URL: {settings.DATABASE_URL}")
    init_db()
    logger.info("Database initialized successfully")
    yield
    logger.info("Shutting down CartSage Backend API")


def create_app() -> FastAPI:
    app = FastAPI(
        title=settings.PROJECT_NAME,
        description="Production-ready offline-first grocery carbon optimizer backend",
        version="1.0.0",
        lifespan=lifespan,
    )

    if settings.BACKEND_CORS_ORIGINS:
        app.add_middleware(
            CORSMiddleware,
            allow_origins=settings.cors_origins_list,
            allow_credentials=True,
            allow_methods=["*"],
            allow_headers=["*"],
        )
    else:
        app.add_middleware(
            CORSMiddleware,
            allow_origins=["*"],
            allow_credentials=True,
            allow_methods=["*"],
            allow_headers=["*"],
        )

    @app.exception_handler(RequestValidationError)
    async def validation_exception_handler(request: Request, exc: RequestValidationError):
        logger.error(f"Validation error: {exc.errors()}")
        return JSONResponse(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            content={"detail": exc.errors(), "body": exc.body},
        )

    @app.exception_handler(SQLAlchemyError)
    async def sqlalchemy_exception_handler(request: Request, exc: SQLAlchemyError):
        logger.error(f"Database error: {str(exc)}")
        return JSONResponse(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            content={"detail": "Database error occurred"},
        )

    @app.exception_handler(Exception)
    async def general_exception_handler(request: Request, exc: Exception):
        logger.error(f"Unhandled exception: {str(exc)}", exc_info=True)
        return JSONResponse(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            content={"detail": "Internal server error"},
        )

    app.include_router(ocr.router, prefix="/api/v1/ocr", tags=["OCR"])
    app.include_router(optimize.router, prefix="/api/v1/optimize", tags=["Optimization"])
    app.include_router(batch.router, prefix="/api/v1/batch", tags=["Batch Processing"])
    app.include_router(data.router, prefix="/api/v1/data", tags=["Data Management"])
    app.include_router(voice.router, prefix="/api/v1/voice", tags=["Voice"])
    app.include_router(chat.router, prefix="/api/v1/chat", tags=["Chat"])
    app.include_router(solana.router, prefix="/api/v1/solana", tags=["Solana"])
    app.include_router(receipts.router, prefix="/api/v1/receipts", tags=["Receipts"])
    app.include_router(challenges.router, prefix="/api/v1/challenges", tags=["Challenges"])
    
    # Killer Features
    app.include_router(meal_planner.router, prefix="/api/v1/meal-planner", tags=["Meal Planner"])
    app.include_router(achievements.router, prefix="/api/v1/achievements", tags=["Achievements"])
    app.include_router(nft.router, prefix="/api/v1/nft", tags=["Carbon NFT"])
    app.include_router(shopping_list.router, prefix="/api/v1/shopping-list", tags=["Shopping List"])
    app.include_router(voice_scan.router, prefix="/api/v1/voice-scan", tags=["Voice Scanner"])
    app.include_router(calendar.router, prefix="/api/v1/calendar", tags=["Carbon Calendar"])
    app.include_router(groups.router, prefix="/api/v1/groups", tags=["Group Challenges"])
    app.include_router(comparison.router, prefix="/api/v1/comparison", tags=["Comparison"])
    app.include_router(tokens.router, prefix="/api/v1/tokens", tags=["$SAGE Tokens"])
    app.include_router(marketplace.router, prefix="/api/v1/marketplace", tags=["Carbon Marketplace"])
    app.include_router(whatsapp.router, prefix="/api/v1/whatsapp", tags=["WhatsApp Bot"])
    app.include_router(blinks.router, prefix="/api/v1/blinks", tags=["Solana Blinks"])
    app.include_router(payments.router, prefix="/api/v1/payments", tags=["Payments"])
    app.include_router(phone_verify.router, prefix="/api/v1/phone", tags=["Phone Verification"])
    app.include_router(elevenlabs.router, prefix="/api/v1/elevenlabs", tags=["ElevenLabs Voice AI"])
    app.include_router(solana_deep.router, prefix="/api/v1/solana", tags=["Solana Deep Integration"])
    app.include_router(openrouter_deep.router, prefix="/api/v1/openrouter", tags=["OpenRouter Multi-Model"])
    app.include_router(gemini_deep.router, prefix="/api/v1/gemini", tags=["Google Gemini AI"])
    
    # 🔥 KILLER FEATURES - Hackathon Winners
    app.include_router(prediction_game.router, prefix="/api/v1/prediction", tags=["🎯 Predict-to-Earn"])
    app.include_router(carbon_battle.router, prefix="/api/v1/battle", tags=["⚔️ Live Battles"])
    app.include_router(carbon_loan.router, prefix="/api/v1/carbon-loan", tags=["💳 Carbon BNPL"])
    app.include_router(b2b_esg.router, prefix="/api/v1/b2b", tags=["🏢 B2B ESG Dashboard"])
    app.include_router(carbon_inheritance.router, prefix="/api/v1/inheritance", tags=["👨‍👩‍👧 Carbon Inheritance"])
    app.include_router(auto_tracker.router, prefix="/api/v1", tags=["🔄 Auto Carbon Tracker"])
    app.include_router(ml_engine.router, prefix="/api/v1", tags=["🧠 ML Carbon Engine"])
    app.include_router(solana_devnet.router, prefix="/api/v1", tags=["🔗 Solana Devnet (REAL)"])

    @app.get("/health", tags=["Health"])
    async def health_check():
        return {"status": "healthy", "service": "cartsage-backend"}

    return app


app = create_app()

