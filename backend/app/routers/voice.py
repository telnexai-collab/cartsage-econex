"""
Voice Router - ElevenLabs Text-to-Speech Integration
"""

import os
from typing import Optional

from fastapi import APIRouter, HTTPException, status
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
import httpx

from app.core.logging import get_logger

router = APIRouter()
logger = get_logger(__name__)

ELEVENLABS_API_KEY = os.getenv("ELEVENLABS_API_KEY")
ELEVENLABS_API_URL = "https://api.elevenlabs.io/v1"

# Voice IDs - using multilingual v2 model
DEFAULT_VOICE_ID = "21m00Tcm4TlvDq8ikWAM"  # Rachel - clear, friendly


class TextToSpeechRequest(BaseModel):
    text: str
    voice_id: Optional[str] = None


class VoiceResponse(BaseModel):
    message: str
    audio_url: Optional[str] = None


@router.post(
    "/speak",
    summary="Convert text to speech using ElevenLabs",
    description="Generate natural-sounding speech from text"
)
async def text_to_speech(request: TextToSpeechRequest):
    """
    Convert text to speech using ElevenLabs API.
    Returns audio stream.
    """
    if not ELEVENLABS_API_KEY:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="ElevenLabs API not configured"
        )
    
    voice_id = request.voice_id or DEFAULT_VOICE_ID
    
    headers = {
        "Accept": "audio/mpeg",
        "Content-Type": "application/json",
        "xi-api-key": ELEVENLABS_API_KEY,
    }
    
    payload = {
        "text": request.text,
        "model_id": "eleven_multilingual_v2",
        "voice_settings": {
            "stability": 0.5,
            "similarity_boost": 0.8,
            "style": 0.2,
            "use_speaker_boost": True
        }
    }
    
    try:
        async with httpx.AsyncClient(timeout=30.0) as client:
            response = await client.post(
                f"{ELEVENLABS_API_URL}/text-to-speech/{voice_id}",
                headers=headers,
                json=payload
            )
            response.raise_for_status()
            
            logger.info(f"Generated speech for text: {request.text[:50]}...")
            
            return StreamingResponse(
                iter([response.content]),
                media_type="audio/mpeg",
                headers={
                    "Content-Disposition": "inline; filename=speech.mp3"
                }
            )
            
    except httpx.HTTPStatusError as e:
        logger.error(f"ElevenLabs API error: {e.response.status_code}")
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Voice generation failed"
        )
    except Exception as e:
        logger.error(f"Voice generation error: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=str(e)
        )


@router.post(
    "/eco-insight",
    summary="Get spoken eco insight",
    description="Generate a spoken eco insight based on carbon footprint"
)
async def spoken_eco_insight(co2_kg: float):
    """
    Generate a spoken eco insight based on CO₂ amount.
    """
    # Generate insight text
    if co2_kg < 2:
        insight = f"Great job! Your grocery basket has just {co2_kg:.1f} kilograms of carbon footprint. That's like charging {int(co2_kg * 150)} smartphones!"
    elif co2_kg < 5:
        insight = f"Your basket has {co2_kg:.1f} kilograms of CO2 emissions. Consider swapping some dairy for plant-based alternatives to reduce this further."
    elif co2_kg < 15:
        insight = f"Your carbon footprint is {co2_kg:.1f} kilograms, equivalent to driving {int(co2_kg * 4)} kilometers. Try more local vegetables!"
    else:
        insight = f"Your basket has a significant footprint of {co2_kg:.1f} kilograms. I recommend reducing red meat and trying lentils instead."
    
    # Convert to speech
    request = TextToSpeechRequest(text=insight)
    return await text_to_speech(request)


@router.get(
    "/voices",
    summary="List available voices"
)
async def list_voices():
    """List available ElevenLabs voices."""
    return {
        "voices": [
            {"id": "21m00Tcm4TlvDq8ikWAM", "name": "Rachel", "description": "Clear, friendly female"},
            {"id": "EXAVITQu4vr4xnSDxMaL", "name": "Bella", "description": "Soft, warm female"},
            {"id": "ErXwobaYiN019PkySvjV", "name": "Antoni", "description": "Well-rounded male"},
            {"id": "VR6AewLTigWG4xSOukaG", "name": "Arnold", "description": "Crisp, confident male"},
        ],
        "default": "21m00Tcm4TlvDq8ikWAM"
    }


@router.get(
    "/health"
)
async def health_check():
    """Check ElevenLabs configuration."""
    return {
        "status": "healthy" if ELEVENLABS_API_KEY else "unconfigured",
        "elevenlabs_configured": bool(ELEVENLABS_API_KEY)
    }
