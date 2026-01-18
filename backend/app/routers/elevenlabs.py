"""
ElevenLabs Deep Integration - Voice AI Features
Killer features for hackathon track prize:
1. Voice Agent - Speaks eco-tips after scans
2. Emotional Voice Feedback - Happy/sad based on CO2
3. Voice Onboarding - Welcome audio
4. Voice Notifications - Achievement unlocks
"""

import os
import base64
from typing import Optional, Literal
from datetime import datetime

from fastapi import APIRouter, HTTPException
from fastapi.responses import StreamingResponse, JSONResponse
from pydantic import BaseModel
import httpx
from dotenv import load_dotenv

from app.core.logging import get_logger

load_dotenv()

router = APIRouter()
logger = get_logger(__name__)

ELEVENLABS_API_KEY = os.getenv("ELEVENLABS_API_KEY")
ELEVENLABS_API_URL = "https://api.elevenlabs.io/v1"

# Voice IDs (ElevenLabs default voices)
VOICES = {
    "sage": "21m00Tcm4TlvDq8ikWAM",  # Rachel - friendly female
    "eco_guru": "AZnzlk1XvdvUeBnXmlld",  # Domi - energetic
    "calm": "EXAVITQu4vr4xnSDxMaL",  # Bella - calm
    "excited": "ErXwobaYiN019PkySvjV",  # Antoni - upbeat
}


class TextToSpeechRequest(BaseModel):
    text: str
    voice: str = "sage"
    emotion: Optional[str] = "neutral"  # neutral, happy, sad, excited


class VoiceAgentRequest(BaseModel):
    context: str  # "scan_result", "achievement", "welcome", "tip"
    data: dict = {}


class EcoTipRequest(BaseModel):
    co2_saved: float
    items_count: int
    top_item: Optional[str] = None


# ============ CORE TTS ============

async def generate_speech(text: str, voice_id: str = "21m00Tcm4TlvDq8ikWAM") -> bytes:
    """Generate speech from text using ElevenLabs API."""
    
    if not ELEVENLABS_API_KEY:
        logger.warning("ElevenLabs not configured, returning mock audio")
        return b""  # Return empty for demo
    
    try:
        async with httpx.AsyncClient(timeout=30.0) as client:
            response = await client.post(
                f"{ELEVENLABS_API_URL}/text-to-speech/{voice_id}",
                headers={
                    "xi-api-key": ELEVENLABS_API_KEY,
                    "Content-Type": "application/json"
                },
                json={
                    "text": text,
                    "model_id": "eleven_monolingual_v1",
                    "voice_settings": {
                        "stability": 0.5,
                        "similarity_boost": 0.75,
                        "style": 0.5,
                        "use_speaker_boost": True
                    }
                }
            )
            
            if response.status_code == 200:
                return response.content
            else:
                logger.error(f"ElevenLabs error: {response.status_code}")
                return b""
    except Exception as e:
        logger.error(f"ElevenLabs request failed: {e}")
        return b""


# ============ VOICE ENDPOINTS ============

@router.post("/speak")
async def text_to_speech(request: TextToSpeechRequest):
    """
    Convert text to speech with emotion.
    Returns audio/mpeg stream.
    """
    voice_id = VOICES.get(request.voice, VOICES["sage"])
    
    # Add emotion to text (ElevenLabs supports SSML-like markers)
    text = request.text
    if request.emotion == "excited":
        text = f"{text}!"
    
    audio_data = await generate_speech(text, voice_id)
    
    if audio_data:
        return StreamingResponse(
            iter([audio_data]),
            media_type="audio/mpeg",
            headers={"Content-Disposition": "inline; filename=speech.mp3"}
        )
    else:
        # Return mock response for demo
        return JSONResponse({
            "status": "mock",
            "text": request.text,
            "message": "Audio would play here (ElevenLabs API key needed)"
        })


@router.post("/eco-feedback")
async def eco_feedback_voice(request: EcoTipRequest):
    """
    Generate emotional voice feedback based on carbon impact.
    - Low CO2: Excited, congratulatory
    - High CO2: Gentle suggestions
    """
    
    if request.co2_saved > 2:
        emotion = "excited"
        script = f"Amazing job! You saved {request.co2_saved:.1f} kilograms of CO2 today. That's like planting {int(request.co2_saved / 0.02)} trees! Keep up the incredible work, eco warrior!"
    elif request.co2_saved > 0.5:
        emotion = "happy"
        script = f"Nice work! Your grocery choices saved {request.co2_saved:.1f} kilograms of carbon. Every little bit helps our planet. You're making a difference!"
    else:
        emotion = "encouraging"
        script = f"I analyzed {request.items_count} items in your cart. Here's a tip: try swapping {request.top_item or 'one item'} for a local alternative to reduce your carbon footprint even more!"
    
    voice_id = VOICES["eco_guru"] if emotion == "excited" else VOICES["sage"]
    audio_data = await generate_speech(script, voice_id)
    
    return {
        "emotion": emotion,
        "script": script,
        "audio_base64": base64.b64encode(audio_data).decode() if audio_data else None,
        "has_audio": bool(audio_data)
    }


@router.get("/welcome")
async def welcome_voice():
    """
    Generate welcome audio for new users.
    Plays on first app visit.
    """
    script = """
    Welcome to CartSage! I'm Sage, your eco-friendly shopping assistant. 
    Scan your grocery receipts, and I'll help you understand your carbon footprint. 
    Together, we can make every shopping trip count for the planet!
    """
    
    audio_data = await generate_speech(script.strip(), VOICES["sage"])
    
    if audio_data:
        return StreamingResponse(
            iter([audio_data]),
            media_type="audio/mpeg"
        )
    return {"script": script, "message": "Audio available with API key"}


@router.post("/achievement")
async def achievement_voice(achievement: str, level: int = 1):
    """
    Voice announcement for unlocked achievements.
    Different enthusiasm levels based on achievement tier.
    """
    
    scripts = {
        "first_scan": "Congratulations! You've completed your first scan! Welcome to the CartSage community!",
        "week_streak": "Incredible! You've scanned every day this week! Your dedication to sustainability is inspiring!",
        "carbon_saver": f"You've officially saved over {level * 10} kilograms of CO2! You're a true carbon warrior!",
        "eco_champion": "You've reached Eco Champion status! Your friends can now see your impact on the leaderboard!",
        "nft_minted": "Your eco-achievement has been minted as an NFT on Solana! Share your impact with the world!",
        "pro_upgrade": "Welcome to CartSage Pro! You now have unlimited scans and maximum staking rewards!"
    }
    
    script = scripts.get(achievement, f"Achievement unlocked: {achievement}! Keep going!")
    voice_id = VOICES["excited"] if level > 2 else VOICES["sage"]
    
    audio_data = await generate_speech(script, voice_id)
    
    return {
        "achievement": achievement,
        "level": level,
        "script": script,
        "audio_base64": base64.b64encode(audio_data).decode() if audio_data else None
    }


@router.post("/scan-narration")
async def narrate_scan_result(
    total_co2: float,
    item_count: int,
    top_items: list[str],
    eco_score: int
):
    """
    Full narration of scan results - the killer feature!
    Provides personalized audio summary of receipt analysis.
    """
    
    # Build dynamic script
    if eco_score >= 80:
        intro = "Wow! Exceptional eco-shopping today!"
        tone = "excited"
    elif eco_score >= 60:
        intro = "Great choices on most items!"
        tone = "happy"
    else:
        intro = "I've analyzed your receipt. Here are some insights."
        tone = "calm"
    
    items_text = ", ".join(top_items[:3]) if top_items else "your items"
    
    script = f"""
    {intro}
    
    I scanned {item_count} items with a total carbon footprint of {total_co2:.1f} kilograms CO2.
    
    Your biggest impact items were: {items_text}.
    
    Your eco-score is {eco_score} out of 100. 
    
    {"Keep up the amazing work!" if eco_score >= 70 else "Try swapping some items next time for even better results!"}
    
    Remember, every small choice adds up to big change!
    """
    
    voice_id = VOICES["eco_guru"] if tone == "excited" else VOICES["sage"]
    audio_data = await generate_speech(script.strip(), voice_id)
    
    return {
        "tone": tone,
        "eco_score": eco_score,
        "script": script.strip(),
        "audio_base64": base64.b64encode(audio_data).decode() if audio_data else None,
        "audio_url": "/api/v1/elevenlabs/play-latest" if audio_data else None
    }


@router.get("/voices")
async def list_voices():
    """List available voice personas."""
    return {
        "voices": [
            {"id": "sage", "name": "Sage", "description": "Friendly, helpful assistant", "gender": "female"},
            {"id": "eco_guru", "name": "Eco Guru", "description": "Energetic, motivational", "gender": "female"},
            {"id": "calm", "name": "Zen", "description": "Calm, soothing", "gender": "female"},
            {"id": "excited", "name": "Spark", "description": "Upbeat, celebratory", "gender": "male"}
        ],
        "default": "sage"
    }


@router.get("/health")
async def elevenlabs_health():
    """Health check for ElevenLabs integration."""
    return {
        "status": "healthy",
        "api_configured": bool(ELEVENLABS_API_KEY),
        "features": [
            "text_to_speech",
            "eco_feedback",
            "welcome_voice",
            "achievement_narration",
            "scan_result_narration"
        ],
        "voices_available": len(VOICES)
    }
