"""
PRODUCTION Carbon Battle Router - RANKED COMPETITIVE SYSTEM
Real-time multiplayer with ELO-based matchmaking, seasons, and tournaments!
Winners get real $SAGE tokens minted to their wallets!
"""

import os
import uuid
import asyncio
import random
import math
from datetime import datetime, timedelta
from typing import Optional, List, Dict, Any
from enum import Enum

from fastapi import APIRouter, HTTPException, Query, BackgroundTasks, WebSocket, WebSocketDisconnect
from pydantic import BaseModel, Field
import httpx

from app.core.logging import get_logger

router = APIRouter()
logger = get_logger(__name__)

SUPABASE_URL = os.getenv("SUPABASE_URL")
SUPABASE_SERVICE_KEY = os.getenv("SUPABASE_SERVICE_ROLE_KEY")

# Groq AI for dynamic question generation
GROQ_API_KEY = os.getenv("GROQ_API_KEY")
GROQ_API_URL = "https://api.groq.com/openai/v1/chat/completions"

# Import Solana functions for real token operations
try:
    from app.routers import solana_devnet
    from app.routers.tokens import earn_tokens, TokenAction, EarnRequest
    SOLANA_ENABLED = True
except ImportError:
    SOLANA_ENABLED = False
    logger.warning("Solana integration not available for battles")


# ============================================
# ENUMS & CONSTANTS
# ============================================

class BattleStatus(str, Enum):
    WAITING = "waiting"
    STAKING = "staking"
    ACTIVE = "active"
    SCORING = "scoring"
    COMPLETED = "completed"
    EXPIRED = "expired"
    CANCELLED = "cancelled"

class BattleMode(str, Enum):
    CLASSIC = "classic"
    SPEED = "speed"
    STREAK = "streak"
    RANKED = "ranked"

class BattleResult(str, Enum):
    CHALLENGER_WINS = "challenger_wins"
    OPPONENT_WINS = "opponent_wins"
    DRAW = "draw"
    FORFEIT = "forfeit"

class RankTier(str, Enum):
    IRON = "iron"
    BRONZE = "bronze"
    SILVER = "silver"
    GOLD = "gold"
    PLATINUM = "platinum"
    DIAMOND = "diamond"
    CHAMPION = "champion"

# Configuration
MIN_STAKE = 10
MAX_STAKE = 1000
MIN_DURATION = 5
MAX_DURATION = 480
DEFAULT_DURATION = 60

# ELO Configuration
STARTING_ELO = 1000
K_FACTOR = 32
MIN_ELO = 100

# Tier thresholds
TIER_THRESHOLDS = {
    RankTier.IRON: 0,
    RankTier.BRONZE: 800,
    RankTier.SILVER: 1000,
    RankTier.GOLD: 1200,
    RankTier.PLATINUM: 1400,
    RankTier.DIAMOND: 1600,
    RankTier.CHAMPION: 1800
}

# Storage (would be Redis/DB in production)
ACTIVE_BATTLES: Dict[str, Dict] = {}
LIVE_SCORES: Dict[str, Dict] = {}
CONNECTED_WEBSOCKETS: Dict[str, List[WebSocket]] = {}
PLAYER_RANKINGS: Dict[str, Dict] = {}
RANKED_QUEUE: List[Dict] = []
SEASONS: Dict[str, Dict] = {}
TOURNAMENTS: Dict[str, Dict] = {}

# Current season (auto-initialize)
CURRENT_SEASON = {
    "id": f"S1-{datetime.now().strftime('%Y%m')}",
    "name": "Season 1: Carbon Warriors",
    "start_date": datetime.now().isoformat(),
    "end_date": (datetime.now() + timedelta(days=30)).isoformat(),
    "rewards": {
        RankTier.CHAMPION.value: {"sage": 5000, "nft_tier": "diamond"},
        RankTier.DIAMOND.value: {"sage": 2500, "nft_tier": "platinum"},
        RankTier.PLATINUM.value: {"sage": 1000, "nft_tier": "gold"},
        RankTier.GOLD.value: {"sage": 500, "nft_tier": "silver"},
    }
}


# ============================================
# PYDANTIC MODELS
# ============================================

class BattleCreate(BaseModel):
    challenger_id: str
    challenger_wallet: Optional[str] = None
    opponent_id: Optional[str] = None
    stake_tokens: int = Field(default=50, ge=MIN_STAKE, le=MAX_STAKE)
    duration_minutes: int = Field(default=DEFAULT_DURATION, ge=MIN_DURATION, le=MAX_DURATION)
    mode: BattleMode = BattleMode.CLASSIC
    private: bool = False

class BattleJoin(BaseModel):
    battle_code: str
    user_id: str
    user_wallet: Optional[str] = None

class BattleScan(BaseModel):
    battle_code: str
    user_id: str
    receipt_id: Optional[str] = None
    co2_amount: float = Field(..., gt=0)
    items_count: int = Field(default=1, ge=1)
    eco_score: float = Field(default=0, ge=0, le=100)

class BattleStake(BaseModel):
    battle_code: str
    user_id: str
    wallet_address: str
    amount: int

class RankedQueueJoin(BaseModel):
    user_id: str
    wallet_address: Optional[str] = None

class TournamentCreate(BaseModel):
    name: str
    max_players: int = Field(default=8, ge=4, le=64)
    entry_fee: int = Field(default=50, ge=0)
    prize_pool: int = Field(default=0)
    start_time: Optional[str] = None

class TournamentJoin(BaseModel):
    tournament_id: str
    user_id: str
    wallet_address: Optional[str] = None


# ============================================
# ELO & RANKING FUNCTIONS
# ============================================

def get_player_ranking(user_id: str) -> Dict:
    """Get or create player ranking"""
    if user_id not in PLAYER_RANKINGS:
        PLAYER_RANKINGS[user_id] = {
            "user_id": user_id,
            "elo": STARTING_ELO,
            "tier": RankTier.SILVER.value,
            "division": 4,
            "wins": 0,
            "losses": 0,
            "streak": 0,
            "peak_elo": STARTING_ELO,
            "season_id": CURRENT_SEASON["id"],
            "season_wins": 0,
            "season_losses": 0,
            "last_match": None,
            "placement_matches": 0,
            "is_placed": False,
        }
    return PLAYER_RANKINGS[user_id]

def calculate_expected_score(player_elo: int, opponent_elo: int) -> float:
    """Calculate expected win probability using ELO formula"""
    return 1 / (1 + math.pow(10, (opponent_elo - player_elo) / 400))

def calculate_elo_change(winner_elo: int, loser_elo: int, is_draw: bool = False) -> tuple:
    """Calculate ELO changes after a match"""
    expected_winner = calculate_expected_score(winner_elo, loser_elo)
    expected_loser = 1 - expected_winner
    
    if is_draw:
        winner_change = int(K_FACTOR * (0.5 - expected_winner))
        loser_change = int(K_FACTOR * (0.5 - expected_loser))
    else:
        winner_change = int(K_FACTOR * (1 - expected_winner))
        loser_change = int(K_FACTOR * (0 - expected_loser))
    
    # Bonus for beating higher-ranked opponent
    if loser_elo > winner_elo and not is_draw:
        bonus = int((loser_elo - winner_elo) / 100) * 5
        winner_change += min(bonus, 20)
    
    return (winner_change, loser_change)

def get_tier_from_elo(elo: int) -> str:
    """Determine tier from ELO rating"""
    tier = RankTier.IRON.value
    for t, threshold in TIER_THRESHOLDS.items():
        if elo >= threshold:
            tier = t.value
    return tier

def get_division_from_elo(elo: int, tier: str) -> int:
    """Get division (4 to 1) within tier"""
    thresholds = list(TIER_THRESHOLDS.values())
    tier_values = list(TIER_THRESHOLDS.keys())
    tier_index = [t.value for t in tier_values].index(tier)
    
    if tier_index >= len(thresholds) - 1:
        return 1  # Champion only has 1 division
    
    tier_min = thresholds[tier_index]
    tier_max = thresholds[tier_index + 1]
    range_per_div = (tier_max - tier_min) / 4
    
    div = 4 - int((elo - tier_min) / range_per_div)
    return max(1, min(4, div))

def update_player_ranking(user_id: str, won: bool, elo_change: int, is_draw: bool = False):
    """Update player ranking after match"""
    ranking = get_player_ranking(user_id)
    
    new_elo = max(MIN_ELO, ranking["elo"] + elo_change)
    ranking["elo"] = new_elo
    ranking["tier"] = get_tier_from_elo(new_elo)
    ranking["division"] = get_division_from_elo(new_elo, ranking["tier"])
    ranking["peak_elo"] = max(ranking["peak_elo"], new_elo)
    ranking["last_match"] = datetime.now().isoformat()
    
    if won:
        ranking["wins"] += 1
        ranking["season_wins"] += 1
        ranking["streak"] = max(0, ranking["streak"]) + 1
    elif not is_draw:
        ranking["losses"] += 1
        ranking["season_losses"] += 1
        ranking["streak"] = min(0, ranking["streak"]) - 1
    
    ranking["placement_matches"] += 1
    if ranking["placement_matches"] >= 5:
        ranking["is_placed"] = True
    
    return ranking


# ============================================
# MATCHMAKING FUNCTIONS
# ============================================

def find_ranked_match(user_id: str) -> Optional[str]:
    """Find a suitable opponent in ranked queue"""
    player = get_player_ranking(user_id)
    player_elo = player["elo"]
    
    # Search for opponent within ELO range (expands over time)
    for queue_entry in RANKED_QUEUE:
        if queue_entry["user_id"] == user_id:
            continue
        
        opponent_elo = queue_entry.get("elo", STARTING_ELO)
        elo_diff = abs(player_elo - opponent_elo)
        
        # Match within 200 ELO initially
        wait_time = (datetime.now() - datetime.fromisoformat(queue_entry["joined_at"])).seconds
        max_elo_diff = 200 + (wait_time // 30) * 50  # Expand by 50 every 30 seconds
        
        if elo_diff <= min(max_elo_diff, 500):
            return queue_entry["user_id"]
    
    return None

async def create_ranked_battle(player1_id: str, player2_id: str) -> Dict:
    """Create a ranked battle between two players"""
    battle_code = generate_battle_code()
    battle_id = str(uuid.uuid4())
    now = datetime.now()
    
    p1 = get_player_ranking(player1_id)
    p2 = get_player_ranking(player2_id)
    
    # Ranked stake based on average tier
    avg_elo = (p1["elo"] + p2["elo"]) / 2
    stake = min(500, max(50, int(avg_elo / 10)))
    
    battle_data = {
        "id": battle_id,
        "battle_code": battle_code,
        "mode": BattleMode.RANKED.value,
        "is_ranked": True,
        "challenger_id": player1_id,
        "challenger_wallet": None,
        "challenger_name": f"Player_{player1_id[:4]}",
        "challenger_elo": p1["elo"],
        "challenger_tier": p1["tier"],
        "opponent_id": player2_id,
        "opponent_wallet": None,
        "opponent_name": f"Player_{player2_id[:4]}",
        "opponent_elo": p2["elo"],
        "opponent_tier": p2["tier"],
        "challenger_co2": 0.0,
        "opponent_co2": 0.0,
        "challenger_scans": 0,
        "opponent_scans": 0,
        "challenger_eco_score": 0.0,
        "opponent_eco_score": 0.0,
        "stake_tokens": stake,
        "prize_pool": stake * 2,
        "challenger_staked": True,  # Auto-staked for ranked
        "opponent_staked": True,
        "status": BattleStatus.ACTIVE.value,
        "winner_id": None,
        "winner_wallet": None,
        "winner_tx": None,
        "elo_change_winner": 0,
        "elo_change_loser": 0,
        "duration_minutes": 30,  # Ranked is always 30 min
        "time_remaining_seconds": 30 * 60,
        "started_at": now.isoformat(),
        "ends_at": (now + timedelta(minutes=30)).isoformat(),
        "created_at": now.isoformat(),
        "private": False,
        "live_viewers": 0,
        "scan_history": [],
        "season_id": CURRENT_SEASON["id"],
    }
    
    ACTIVE_BATTLES[battle_code] = battle_data
    LIVE_SCORES[battle_code] = {
        "challenger": {"co2": 0, "scans": 0, "eco_score": 0},
        "opponent": {"co2": 0, "scans": 0, "eco_score": 0}
    }
    
    return battle_data


# ============================================
# TOURNAMENT FUNCTIONS
# ============================================

def generate_bracket(players: List[str]) -> Dict:
    """Generate tournament bracket"""
    random.shuffle(players)
    
    # Pad to power of 2
    bracket_size = 1
    while bracket_size < len(players):
        bracket_size *= 2
    
    while len(players) < bracket_size:
        players.append(None)  # BYE
    
    rounds = []
    current_round = []
    
    for i in range(0, len(players), 2):
        match = {
            "id": str(uuid.uuid4()),
            "player1": players[i],
            "player2": players[i + 1],
            "winner": players[i] if players[i + 1] is None else None,  # Auto-win for BYE
            "battle_code": None,
            "status": "pending"
        }
        current_round.append(match)
    
    rounds.append(current_round)
    
    return {
        "rounds": rounds,
        "total_rounds": int(math.log2(bracket_size)),
        "current_round": 0
    }


# ============================================
# HELPER FUNCTIONS
# ============================================

def generate_battle_code() -> str:
    chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
    return "".join(random.choice(chars) for _ in range(6))

def calculate_winner(battle: Dict) -> Dict:
    mode = battle.get("mode", "classic")
    
    challenger_score = battle.get("challenger_co2", 0)
    opponent_score = battle.get("opponent_co2", 0)
    
    if mode == "classic" or mode == "ranked":
        if challenger_score < opponent_score:
            return {"winner": "challenger", "margin": opponent_score - challenger_score}
        elif opponent_score < challenger_score:
            return {"winner": "opponent", "margin": challenger_score - opponent_score}
    
    return {"winner": "draw", "margin": 0}


async def update_eco_wallet_balance(wallet_address: str, amount: int, is_win: bool = True) -> bool:
    """Update eco_wallets balance after staked battle win/loss."""
    if not SUPABASE_URL or not SUPABASE_SERVICE_KEY:
        logger.warning("Supabase not configured for eco_wallets update")
        return False
    
    headers = {
        "apikey": SUPABASE_SERVICE_KEY,
        "Authorization": f"Bearer {SUPABASE_SERVICE_KEY}",
        "Content-Type": "application/json",
        "Prefer": "return=representation"
    }
    
    try:
        async with httpx.AsyncClient(timeout=30.0) as client:
            # Get current balance
            response = await client.get(
                f"{SUPABASE_URL}/rest/v1/eco_wallets",
                headers=headers,
                params={"wallet_address": f"eq.{wallet_address}"}
            )
            
            if response.status_code == 200 and response.json():
                current = response.json()[0]
                current_tokens = current.get("eco_tokens", 0) or 0
                
                # Calculate new balance
                if is_win:
                    new_balance = current_tokens + amount
                    action = "won"
                else:
                    new_balance = max(0, current_tokens - amount)  # Prevent negative balance
                    action = "lost"
                
                # Update balance
                update_response = await client.patch(
                    f"{SUPABASE_URL}/rest/v1/eco_wallets",
                    headers=headers,
                    params={"wallet_address": f"eq.{wallet_address}"},
                    json={"eco_tokens": new_balance}
                )
                
                if update_response.status_code == 200:
                    logger.info(f"Battle {action}: Updated {wallet_address[:8]}... balance by {'+' if is_win else '-'}{amount} SAGE (new: {new_balance})")
                    return True
            else:
                logger.warning(f"Wallet {wallet_address[:8]}... not found in eco_wallets")
    
    except Exception as e:
        logger.error(f"Failed to update eco_wallet balance: {e}")
    
    return False

async def mint_winner_reward(winner_wallet: str, amount: int, battle_code: str, user_id: str = "demo-user") -> str:
    """Award battle winner tokens through centralized token system"""
    if not SOLANA_ENABLED:
        return ""
    
    try:
        # Use centralized token system
        tx = await earn_tokens(EarnRequest(
            user_id=user_id,
            action=TokenAction.BATTLE_WIN,
            amount=float(amount),
            metadata={"battle_code": battle_code, "wallet": winner_wallet}
        ))
        
        return tx.tx_signature or ""
    except Exception as e:
        logger.error(f"Failed to mint winner reward: {e}")
        # Fallback to direct minting if tokens router fails but solana is up
        try:
            if solana_devnet.SAGE_TOKEN_MINT:
                amount_base = int(amount * (10 ** solana_devnet.TOKEN_STATE.get("decimals", 9)))
                return await solana_devnet.mint_tokens_to(solana_devnet.SAGE_TOKEN_MINT, winner_wallet, amount_base)
        except:
            pass
        return ""

async def broadcast_battle_update(battle_code: str, update_type: str, data: Dict):
    if battle_code not in CONNECTED_WEBSOCKETS:
        return
    
    message = {"type": update_type, "data": data, "timestamp": datetime.now().isoformat()}
    
    for websocket in CONNECTED_WEBSOCKETS[battle_code]:
        try:
            await websocket.send_json(message)
        except:
            pass


# ============================================
# WEBSOCKET
# ============================================

@router.websocket("/ws/{battle_code}")
async def battle_websocket(websocket: WebSocket, battle_code: str):
    await websocket.accept()
    
    if battle_code not in CONNECTED_WEBSOCKETS:
        CONNECTED_WEBSOCKETS[battle_code] = []
    CONNECTED_WEBSOCKETS[battle_code].append(websocket)
    
    try:
        if battle_code in ACTIVE_BATTLES:
            await websocket.send_json({
                "type": "battle_state",
                "data": ACTIVE_BATTLES[battle_code]
            })
        
        while True:
            data = await websocket.receive_json()
            if data.get("type") == "ping":
                await websocket.send_json({"type": "pong"})
                    
    except WebSocketDisconnect:
        CONNECTED_WEBSOCKETS[battle_code].remove(websocket)
        if not CONNECTED_WEBSOCKETS[battle_code]:
            del CONNECTED_WEBSOCKETS[battle_code]


# ============================================
# RANKED ENDPOINTS
# ============================================

@router.post("/ranked/queue")
async def join_ranked_queue(request: RankedQueueJoin):
    """Join ranked matchmaking queue"""
    player = get_player_ranking(request.user_id)
    
    # Check if already in queue
    for entry in RANKED_QUEUE:
        if entry["user_id"] == request.user_id:
            raise HTTPException(status_code=400, detail="Already in queue")
    
    # Add to queue
    queue_entry = {
        "user_id": request.user_id,
        "wallet": request.wallet_address,
        "elo": player["elo"],
        "tier": player["tier"],
        "joined_at": datetime.now().isoformat()
    }
    RANKED_QUEUE.append(queue_entry)
    
    # Try to find match
    opponent_id = find_ranked_match(request.user_id)
    
    if opponent_id:
        # Remove both from queue
        RANKED_QUEUE[:] = [e for e in RANKED_QUEUE if e["user_id"] not in [request.user_id, opponent_id]]
        
        # Create ranked battle
        battle = await create_ranked_battle(request.user_id, opponent_id)
        
        return {
            "status": "matched",
            "battle_code": battle["battle_code"],
            "opponent": {
                "id": opponent_id,
                "elo": battle["opponent_elo"],
                "tier": battle["opponent_tier"]
            },
            "message": "Match found! Battle starting..."
        }
    
    return {
        "status": "queued",
        "position": len(RANKED_QUEUE),
        "elo": player["elo"],
        "tier": player["tier"],
        "estimated_wait": "~30 seconds",
        "message": "Searching for opponent..."
    }

@router.delete("/ranked/queue/{user_id}")
async def leave_ranked_queue(user_id: str):
    """Leave ranked queue"""
    RANKED_QUEUE[:] = [e for e in RANKED_QUEUE if e["user_id"] != user_id]
    return {"success": True, "message": "Left ranked queue"}

@router.get("/ranked/queue/status/{user_id}")
async def get_queue_status(user_id: str):
    """Check queue status"""
    for i, entry in enumerate(RANKED_QUEUE):
        if entry["user_id"] == user_id:
            return {
                "in_queue": True,
                "position": i + 1,
                "wait_time": (datetime.now() - datetime.fromisoformat(entry["joined_at"])).seconds,
                "estimated_match": "~30 seconds"
            }
    return {"in_queue": False}

@router.get("/ranked/leaderboard")
async def get_ranked_leaderboard(tier: Optional[str] = None, limit: int = 50):
    """Get ranked leaderboard"""
    rankings = list(PLAYER_RANKINGS.values())
    
    if tier:
        rankings = [r for r in rankings if r["tier"] == tier]
    
    # Sort by ELO
    rankings.sort(key=lambda x: x["elo"], reverse=True)
    
    leaderboard = []
    for i, player in enumerate(rankings[:limit]):
        win_rate = 0
        total = player["wins"] + player["losses"]
        if total > 0:
            win_rate = round(player["wins"] / total * 100, 1)
        
        leaderboard.append({
            "rank": i + 1,
            "user_id": player["user_id"],
            "elo": player["elo"],
            "tier": player["tier"],
            "division": player["division"],
            "wins": player["wins"],
            "losses": player["losses"],
            "win_rate": win_rate,
            "streak": player["streak"],
            "peak_elo": player["peak_elo"],
            "is_placed": player["is_placed"]
        })
    
    return {
        "season": CURRENT_SEASON["id"],
        "total_players": len(PLAYER_RANKINGS),
        "leaderboard": leaderboard
    }

@router.get("/ranked/player/{user_id}")
async def get_player_rank(user_id: str):
    """Get player's rank info"""
    player = get_player_ranking(user_id)
    
    # Calculate rank position
    all_elos = sorted([p["elo"] for p in PLAYER_RANKINGS.values()], reverse=True)
    position = all_elos.index(player["elo"]) + 1 if player["elo"] in all_elos else len(all_elos)
    
    total = player["wins"] + player["losses"]
    win_rate = round(player["wins"] / total * 100, 1) if total > 0 else 0
    
    # Next rank info
    tier_list = list(RankTier)
    current_tier_index = [t.value for t in tier_list].index(player["tier"])
    next_tier = tier_list[current_tier_index + 1].value if current_tier_index < len(tier_list) - 1 else None
    elo_to_next = TIER_THRESHOLDS.get(RankTier(next_tier), 0) - player["elo"] if next_tier else 0
    
    return {
        **player,
        "global_rank": position,
        "percentile": round((1 - position / max(1, len(PLAYER_RANKINGS))) * 100, 1),
        "win_rate": win_rate,
        "next_tier": next_tier,
        "elo_to_next_tier": max(0, elo_to_next),
        "season": CURRENT_SEASON
    }


# ============================================
# SEASON ENDPOINTS
# ============================================

@router.get("/seasons/current")
async def get_current_season():
    """Get current season info"""
    days_remaining = (datetime.fromisoformat(CURRENT_SEASON["end_date"]) - datetime.now()).days
    
    return {
        **CURRENT_SEASON,
        "days_remaining": max(0, days_remaining),
        "total_players": len(PLAYER_RANKINGS),
        "top_players": sorted(
            list(PLAYER_RANKINGS.values()), 
            key=lambda x: x["elo"], 
            reverse=True
        )[:10]
    }


# ============================================
# TOURNAMENT ENDPOINTS
# ============================================

@router.post("/tournaments/create")
async def create_tournament(tournament: TournamentCreate):
    """Create a new tournament"""
    tournament_id = str(uuid.uuid4())
    
    tourn = {
        "id": tournament_id,
        "name": tournament.name,
        "max_players": tournament.max_players,
        "entry_fee": tournament.entry_fee,
        "prize_pool": tournament.prize_pool or (tournament.entry_fee * tournament.max_players),
        "start_time": tournament.start_time or (datetime.now() + timedelta(hours=1)).isoformat(),
        "status": "registration",
        "players": [],
        "bracket": None,
        "created_at": datetime.now().isoformat()
    }
    
    TOURNAMENTS[tournament_id] = tourn
    
    return {
        "success": True,
        "tournament": tourn,
        "join_url": f"/tournaments/{tournament_id}/join"
    }

@router.post("/tournaments/{tournament_id}/join")
async def join_tournament(tournament_id: str, request: TournamentJoin):
    """Join a tournament"""
    if tournament_id not in TOURNAMENTS:
        raise HTTPException(status_code=404, detail="Tournament not found")
    
    tourn = TOURNAMENTS[tournament_id]
    
    if tourn["status"] != "registration":
        raise HTTPException(status_code=400, detail="Registration closed")
    
    if len(tourn["players"]) >= tourn["max_players"]:
        raise HTTPException(status_code=400, detail="Tournament full")
    
    if request.user_id in tourn["players"]:
        raise HTTPException(status_code=400, detail="Already registered")
    
    tourn["players"].append(request.user_id)
    
    return {
        "success": True,
        "position": len(tourn["players"]),
        "players_registered": len(tourn["players"]),
        "max_players": tourn["max_players"]
    }

@router.post("/tournaments/{tournament_id}/start")
async def start_tournament(tournament_id: str):
    """Start a tournament (generate bracket)"""
    if tournament_id not in TOURNAMENTS:
        raise HTTPException(status_code=404, detail="Tournament not found")
    
    tourn = TOURNAMENTS[tournament_id]
    
    if len(tourn["players"]) < 4:
        raise HTTPException(status_code=400, detail="Need at least 4 players")
    
    tourn["bracket"] = generate_bracket(tourn["players"].copy())
    tourn["status"] = "active"
    
    return {
        "success": True,
        "bracket": tourn["bracket"],
        "first_round_matches": tourn["bracket"]["rounds"][0]
    }

@router.get("/tournaments")
async def list_tournaments(status: Optional[str] = None):
    """List tournaments"""
    tournaments = list(TOURNAMENTS.values())
    
    if status:
        tournaments = [t for t in tournaments if t["status"] == status]
    
    return {
        "total": len(tournaments),
        "tournaments": tournaments
    }

@router.get("/tournaments/{tournament_id}")
async def get_tournament(tournament_id: str):
    """Get tournament details"""
    if tournament_id not in TOURNAMENTS:
        raise HTTPException(status_code=404, detail="Tournament not found")
    
    return TOURNAMENTS[tournament_id]


# ============================================
# BATTLE ENDPOINTS (Original + Enhanced)
# ============================================

@router.post("/create")
async def create_battle(battle: BattleCreate):
    """Create a new carbon battle"""
    battle_code = generate_battle_code()
    battle_id = str(uuid.uuid4())
    now = datetime.now()
    
    battle_data = {
        "id": battle_id,
        "battle_code": battle_code,
        "mode": battle.mode.value,
        "is_ranked": battle.mode == BattleMode.RANKED,
        "challenger_id": battle.challenger_id,
        "challenger_wallet": battle.challenger_wallet,
        "challenger_name": f"Player_{battle.challenger_id[:4]}",
        "opponent_id": battle.opponent_id,
        "opponent_wallet": None,
        "opponent_name": None,
        "challenger_co2": 0.0,
        "opponent_co2": 0.0,
        "challenger_scans": 0,
        "opponent_scans": 0,
        "challenger_eco_score": 0.0,
        "opponent_eco_score": 0.0,
        "stake_tokens": battle.stake_tokens,
        "prize_pool": battle.stake_tokens * 2,
        "challenger_staked": False,
        "opponent_staked": False,
        "status": BattleStatus.WAITING.value,
        "winner_id": None,
        "winner_wallet": None,
        "winner_tx": None,
        "duration_minutes": battle.duration_minutes,
        "time_remaining_seconds": battle.duration_minutes * 60,
        "started_at": None,
        "ends_at": None,
        "created_at": now.isoformat(),
        "private": battle.private,
        "live_viewers": 0,
        "scan_history": [],
    }
    
    ACTIVE_BATTLES[battle_code] = battle_data
    LIVE_SCORES[battle_code] = {
        "challenger": {"co2": 0, "scans": 0, "eco_score": 0},
        "opponent": {"co2": 0, "scans": 0, "eco_score": 0}
    }
    
    return {
        "success": True,
        "battle_code": battle_code,
        "battle": battle_data,
        "join_url": f"/battle/{battle_code}",
        "stake_required": battle.stake_tokens,
        "message": f"Battle created! Share code: {battle_code}"
    }

@router.post("/join")
async def join_battle(join: BattleJoin):
    """Join an existing battle"""
    if join.battle_code not in ACTIVE_BATTLES:
        raise HTTPException(status_code=404, detail="Battle not found")
    
    battle = ACTIVE_BATTLES[join.battle_code]
    
    if battle["status"] != BattleStatus.WAITING.value:
        raise HTTPException(status_code=400, detail="Battle already started")
    
    if battle["challenger_id"] == join.user_id:
        raise HTTPException(status_code=400, detail="Cannot join your own battle")
    
    battle["opponent_id"] = join.user_id
    battle["opponent_wallet"] = join.user_wallet
    battle["opponent_name"] = f"Player_{join.user_id[:4]}"
    battle["status"] = BattleStatus.STAKING.value
    
    await broadcast_battle_update(join.battle_code, "opponent_joined", {
        "opponent_id": join.user_id,
        "opponent_name": battle["opponent_name"]
    })
    
    return {"success": True, "battle": battle}

@router.post("/stake")
async def stake_tokens(stake: BattleStake):
    """Stake tokens for battle"""
    if stake.battle_code not in ACTIVE_BATTLES:
        raise HTTPException(status_code=404, detail="Battle not found")
    
    battle = ACTIVE_BATTLES[stake.battle_code]
    
    if stake.user_id == battle["challenger_id"]:
        battle["challenger_staked"] = True
        battle["challenger_wallet"] = stake.wallet_address
    elif stake.user_id == battle["opponent_id"]:
        battle["opponent_staked"] = True
        battle["opponent_wallet"] = stake.wallet_address
    else:
        raise HTTPException(status_code=400, detail="Not a participant")
    
    if battle["challenger_staked"] and battle["opponent_staked"]:
        now = datetime.now()
        end_time = now + timedelta(minutes=battle["duration_minutes"])
        
        battle["status"] = BattleStatus.ACTIVE.value
        battle["started_at"] = now.isoformat()
        battle["ends_at"] = end_time.isoformat()
        
        await broadcast_battle_update(stake.battle_code, "battle_started", {
            "started_at": battle["started_at"],
            "ends_at": battle["ends_at"]
        })
    
    return {
        "success": True,
        "staked": stake.amount,
        "both_staked": battle["challenger_staked"] and battle["opponent_staked"],
        "battle_status": battle["status"]
    }

@router.post("/scan")
async def record_scan(scan: BattleScan):
    """Record a scan during battle"""
    if scan.battle_code not in ACTIVE_BATTLES:
        raise HTTPException(status_code=404, detail="Battle not found")
    
    battle = ACTIVE_BATTLES[scan.battle_code]
    
    if battle["status"] != BattleStatus.ACTIVE.value:
        raise HTTPException(status_code=400, detail="Battle is not active")
    
    if scan.user_id == battle["challenger_id"]:
        role = "challenger"
        battle["challenger_co2"] += scan.co2_amount
        battle["challenger_scans"] += 1
        battle["challenger_eco_score"] = max(battle["challenger_eco_score"], scan.eco_score)
    elif scan.user_id == battle["opponent_id"]:
        role = "opponent"
        battle["opponent_co2"] += scan.co2_amount
        battle["opponent_scans"] += 1
        battle["opponent_eco_score"] = max(battle["opponent_eco_score"], scan.eco_score)
    else:
        raise HTTPException(status_code=400, detail="Not a participant")
    
    LIVE_SCORES[scan.battle_code][role] = {
        "co2": battle[f"{role}_co2"],
        "scans": battle[f"{role}_scans"],
        "eco_score": battle[f"{role}_eco_score"]
    }
    
    battle["scan_history"].append({
        "user_id": scan.user_id,
        "role": role,
        "co2": scan.co2_amount,
        "items": scan.items_count,
        "eco_score": scan.eco_score,
        "timestamp": datetime.now().isoformat()
    })
    
    await broadcast_battle_update(scan.battle_code, "scan_recorded", {
        "role": role,
        "co2": scan.co2_amount,
        "total_co2": battle[f"{role}_co2"],
        "scans": battle[f"{role}_scans"]
    })
    
    return {
        "success": True,
        "recorded_co2": scan.co2_amount,
        "total_co2": battle[f"{role}_co2"],
        "total_scans": battle[f"{role}_scans"]
    }

@router.post("/end/{battle_code}")
async def end_battle(battle_code: str, background_tasks: BackgroundTasks):
    """End a battle and distribute rewards"""
    if battle_code not in ACTIVE_BATTLES:
        raise HTTPException(status_code=404, detail="Battle not found")
    
    battle = ACTIVE_BATTLES[battle_code]
    
    if battle["status"] == BattleStatus.COMPLETED.value:
        return {"success": True, "battle": battle}
    
    result = calculate_winner(battle)
    winner_role = result["winner"]
    
    battle["status"] = BattleStatus.COMPLETED.value
    
    winner_tx = None
    elo_winner = 0
    elo_loser = 0
    
    # Determine winner
    if winner_role == "challenger":
        battle["winner_id"] = battle["challenger_id"]
        battle["winner_wallet"] = battle["challenger_wallet"]
        winner_id = battle["challenger_id"]
        loser_id = battle["opponent_id"]
    elif winner_role == "opponent":
        battle["winner_id"] = battle["opponent_id"]
        battle["winner_wallet"] = battle["opponent_wallet"]
        winner_id = battle["opponent_id"]
        loser_id = battle["challenger_id"]
    else:
        winner_id = None
        loser_id = None
    
    # Update ELO for ranked matches
    if battle.get("is_ranked") and winner_id and loser_id:
        winner_elo = get_player_ranking(winner_id)["elo"]
        loser_elo = get_player_ranking(loser_id)["elo"]
        
        elo_winner, elo_loser = calculate_elo_change(winner_elo, loser_elo)
        
        update_player_ranking(winner_id, True, elo_winner)
        update_player_ranking(loser_id, False, elo_loser)
        
        battle["elo_change_winner"] = elo_winner
        battle["elo_change_loser"] = elo_loser
    
    # Mint reward
    if battle["winner_wallet"] and battle["prize_pool"] > 0:
        winner_tx = await mint_winner_reward(
            battle["winner_wallet"], 
            battle["prize_pool"], 
            battle_code
        )
        battle["winner_tx"] = winner_tx
    
    # Update eco_wallets for staked battles
    stake_amount = battle.get("stake_tokens", 0)
    if stake_amount > 0 and winner_role != "draw":
        winner_wallet = battle.get("winner_wallet")
        loser_wallet = battle.get("challenger_wallet") if winner_role == "opponent" else battle.get("opponent_wallet")
        
        # Winner gains stake (doubled since they get their stake back + loser's stake)
        if winner_wallet:
            await update_eco_wallet_balance(winner_wallet, stake_amount, is_win=True)
            logger.info(f"Battle {battle_code}: Winner {winner_wallet[:8]}... gains {stake_amount} SAGE")
        
        # Loser loses their stake
        if loser_wallet:
            await update_eco_wallet_balance(loser_wallet, stake_amount, is_win=False)
            logger.info(f"Battle {battle_code}: Loser {loser_wallet[:8]}... loses {stake_amount} SAGE")
    
    await broadcast_battle_update(battle_code, "battle_completed", {
        "winner_id": battle["winner_id"],
        "winner_wallet": battle["winner_wallet"],
        "prize_pool": battle["prize_pool"],
        "winner_tx": winner_tx,
        "elo_change": {"winner": elo_winner, "loser": elo_loser},
        "result": result
    })
    
    return {
        "success": True,
        "battle": battle,
        "result": result,
        "elo_change": {"winner": elo_winner, "loser": elo_loser},
        "winner_tx": winner_tx,
        "explorer_url": f"https://explorer.solana.com/tx/{winner_tx}?cluster=devnet" if winner_tx else None
    }

@router.get("/active")
async def get_active_battles(mode: Optional[str] = None, limit: int = 20):
    """Get all active public battles"""
    active = [
        b for b in ACTIVE_BATTLES.values()
        if b["status"] in [BattleStatus.WAITING.value, BattleStatus.ACTIVE.value]
        and not b.get("private", False)
    ]
    
    if mode:
        active = [b for b in active if b["mode"] == mode]
    
    active.sort(key=lambda x: x["stake_tokens"], reverse=True)
    
    return {
        "total": len(active),
        "battles": active[:limit],
        "modes": [m.value for m in BattleMode]
    }

@router.get("/{battle_code}")
async def get_battle(battle_code: str):
    """Get battle details"""
    if battle_code not in ACTIVE_BATTLES:
        raise HTTPException(status_code=404, detail="Battle not found")
    
    battle = ACTIVE_BATTLES[battle_code]
    
    if battle["ends_at"] and battle["status"] == BattleStatus.ACTIVE.value:
        end_time = datetime.fromisoformat(battle["ends_at"])
        remaining = (end_time - datetime.now()).total_seconds()
        battle["time_remaining_seconds"] = max(0, int(remaining))
    
    battle["live_viewers"] = len(CONNECTED_WEBSOCKETS.get(battle_code, []))
    
    return battle

@router.get("/user/{user_id}/stats")
async def get_user_battle_stats(user_id: str):
    """Get user's battle statistics"""
    user_battles = [
        b for b in ACTIVE_BATTLES.values()
        if b["challenger_id"] == user_id or b["opponent_id"] == user_id
    ]
    
    completed = [b for b in user_battles if b["status"] == BattleStatus.COMPLETED.value]
    wins = [b for b in completed if b["winner_id"] == user_id]
    
    total_earned = sum(b["prize_pool"] for b in wins)
    
    # Include ranking info
    ranking = get_player_ranking(user_id)
    
    return {
        "user_id": user_id,
        "total_battles": len(user_battles),
        "completed": len(completed),
        "wins": len(wins),
        "losses": len(completed) - len(wins),
        "win_rate": round(len(wins) / len(completed) * 100, 1) if completed else 0,
        "total_earned_sage": total_earned,
        "elo": ranking["elo"],
        "tier": ranking["tier"],
        "division": ranking["division"],
        "streak": ranking["streak"],
        "peak_elo": ranking["peak_elo"],
        "is_placed": ranking["is_placed"]
    }

@router.get("/leaderboard")
async def get_battle_leaderboard(period: str = "all"):
    """Get battle leaderboard"""
    wins_by_user = {}
    
    for battle in ACTIVE_BATTLES.values():
        if battle["status"] != BattleStatus.COMPLETED.value:
            continue
        
        winner = battle.get("winner_id")
        if winner:
            if winner not in wins_by_user:
                wins_by_user[winner] = {"wins": 0, "earned": 0, "battles": 0}
            wins_by_user[winner]["wins"] += 1
            wins_by_user[winner]["earned"] += battle["prize_pool"]
        
        for pid in [battle["challenger_id"], battle["opponent_id"]]:
            if pid:
                if pid not in wins_by_user:
                    wins_by_user[pid] = {"wins": 0, "earned": 0, "battles": 0}
                wins_by_user[pid]["battles"] += 1
    
    leaderboard = [
        {"user_id": uid, **stats, **get_player_ranking(uid)}
        for uid, stats in sorted(wins_by_user.items(), key=lambda x: x[1]["wins"], reverse=True)
    ]
    
    return {
        "period": period,
        "total_players": len(leaderboard),
        "leaderboard": leaderboard[:20]
    }


# Fallback questions if Groq fails
FALLBACK_QUESTIONS = {
    "easy": [
        {"question": "What is the main gas that causes global warming?", "options": ["Oxygen", "Carbon Dioxide", "Nitrogen", "Hydrogen"], "correct": 1, "explanation": "CO₂ is the primary greenhouse gas from human activities."},
        {"question": "Which uses less water - shower or bath?", "options": ["Shower", "Bath", "Same amount", "Depends on the day"], "correct": 0, "explanation": "A 5-minute shower uses about 40L vs 80L for a bath."},
        {"question": "What does 'carbon footprint' measure?", "options": ["Shoe size", "CO₂ emissions", "Walking distance", "Carbon in soil"], "correct": 1, "explanation": "It measures the total greenhouse gases you produce."},
    ],
    "medium": [
        {"question": "How much CO₂ does a tree absorb per year?", "options": ["5 kg", "22 kg", "50 kg", "100 kg"], "correct": 1, "explanation": "A mature tree absorbs about 22 kg of CO₂ per year."},
        {"question": "What % of global emissions come from food?", "options": ["5%", "15%", "26%", "50%"], "correct": 2, "explanation": "Food production accounts for about 26% of global emissions."},
        {"question": "Which transport has lowest carbon footprint?", "options": ["Electric car", "Bus", "Train", "Bicycle"], "correct": 3, "explanation": "Cycling has nearly zero direct emissions."},
    ],
    "hard": [
        {"question": "What is the Paris Agreement temperature target?", "options": ["0.5°C", "1.5°C", "2.5°C", "3.5°C"], "correct": 1, "explanation": "Limit warming to 1.5°C above pre-industrial levels."},
        {"question": "How long for a plastic bottle to decompose?", "options": ["50 years", "100 years", "450 years", "1000 years"], "correct": 2, "explanation": "Plastic bottles take approximately 450 years."},
        {"question": "Which country has highest per capita emissions?", "options": ["China", "USA", "Qatar", "India"], "correct": 2, "explanation": "Qatar has highest per capita due to oil/gas industry."},
    ]
}


class QuestionRequest(BaseModel):
    tier: str = "silver"  # Player's rank tier
    count: int = 5  # Number of questions to generate


@router.post("/generate-questions")
async def generate_battle_questions(request: QuestionRequest):
    """
    Generate eco-quiz questions using Groq AI based on player's tier.
    Questions get progressively harder for higher ranks.
    """
    # Determine difficulty based on tier
    if request.tier in ["iron", "bronze"]:
        difficulty = "easy"
        difficulty_desc = "simple, beginner-friendly"
    elif request.tier in ["silver", "gold"]:
        difficulty = "medium"
        difficulty_desc = "intermediate, requires some environmental knowledge"
    else:  # platinum, diamond, champion
        difficulty = "hard"
        difficulty_desc = "challenging, requires detailed climate science knowledge"
    
    # Try Groq AI for dynamic questions
    if GROQ_API_KEY:
        try:
            async with httpx.AsyncClient() as client:
                prompt = f"""Generate exactly {request.count} eco-quiz questions about carbon footprint, sustainability, and climate change.
                
Difficulty level: {difficulty_desc}

For each question, provide:
1. A clear question
2. Exactly 4 multiple choice options
3. The correct answer index (0-3)
4. A brief explanation

Return ONLY valid JSON in this exact format:
{{
    "questions": [
        {{
            "question": "Question text here?",
            "options": ["Option A", "Option B", "Option C", "Option D"],
            "correct": 0,
            "explanation": "Brief explanation here."
        }}
    ]
}}

Topics to cover: carbon emissions, sustainable living, climate science, renewable energy, food sustainability, transportation impact, recycling, water conservation.

Make questions educational and interesting. Vary the topics across questions."""

                response = await client.post(
                    GROQ_API_URL,
                    headers={
                        "Authorization": f"Bearer {GROQ_API_KEY}",
                        "Content-Type": "application/json"
                    },
                    json={
                        "model": "llama-3.3-70b-versatile",
                        "messages": [
                            {"role": "system", "content": "You are an eco-quiz generator. Return ONLY valid JSON, no markdown or extra text."},
                            {"role": "user", "content": prompt}
                        ],
                        "temperature": 0.8,
                        "max_tokens": 2000
                    },
                    timeout=30.0
                )
                
                if response.status_code == 200:
                    data = response.json()
                    content = data["choices"][0]["message"]["content"]
                    
                    # Parse JSON from response
                    import json
                    # Clean up response if it has markdown
                    if "```json" in content:
                        content = content.split("```json")[1].split("```")[0]
                    elif "```" in content:
                        content = content.split("```")[1].split("```")[0]
                    
                    questions_data = json.loads(content.strip())
                    
                    return {
                        "questions": questions_data.get("questions", [])[:request.count],
                        "difficulty": difficulty,
                        "tier": request.tier,
                        "source": "groq_ai"
                    }
                    
        except Exception as e:
            logger.error(f"Groq question generation failed: {e}")
    
    # Fallback to predefined questions
    import random
    questions = FALLBACK_QUESTIONS.get(difficulty, FALLBACK_QUESTIONS["medium"])
    selected = random.sample(questions * 3, min(request.count, len(questions) * 3))[:request.count]
    
    return {
        "questions": selected,
        "difficulty": difficulty,
        "tier": request.tier,
        "source": "fallback"
    }
