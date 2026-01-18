"""
Group Challenges Router - Production Ready with Chat & Notifications
Team-based challenges with real-time messaging and activity feed
"""

import os
import uuid
from typing import List, Optional
from datetime import datetime, timedelta
from enum import Enum

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
import httpx

from app.core.logging import get_logger

router = APIRouter()
logger = get_logger(__name__)

SUPABASE_URL = os.getenv("SUPABASE_URL")
SUPABASE_SERVICE_KEY = os.getenv("SUPABASE_SERVICE_ROLE_KEY")


class GroupStatus(str, Enum):
    ACTIVE = "active"
    FINISHED = "finished"
    PENDING = "pending"


class MessageType(str, Enum):
    CHAT = "chat"
    SYSTEM = "system"
    ACHIEVEMENT = "achievement"
    CONTRIBUTION = "contribution"


class GroupMember(BaseModel):
    user_id: str
    name: str
    avatar: Optional[str] = None
    contribution_co2: float
    receipts_count: int
    joined_at: str
    rank: int
    is_creator: bool = False
    last_active: Optional[str] = None


class GroupMessage(BaseModel):
    id: str
    group_id: str
    user_id: str
    user_name: str
    message_type: str
    content: str
    created_at: str
    metadata: Optional[dict] = None


class GroupNotification(BaseModel):
    id: str
    group_id: str
    user_id: Optional[str]
    title: str
    message: str
    notification_type: str
    read: bool = False
    created_at: str


class GroupActivity(BaseModel):
    id: str
    group_id: str
    user_id: str
    user_name: str
    activity_type: str
    description: str
    value: Optional[float] = None
    created_at: str


class Group(BaseModel):
    id: str
    name: str
    description: str
    icon: str
    created_by: str
    created_at: str
    challenge_type: str
    target_value: float
    current_value: float
    progress: float
    members: List[GroupMember]
    member_count: int
    status: str
    ends_at: str
    reward_tokens: int
    recent_activity: Optional[List[GroupActivity]] = None
    unread_messages: int = 0


class CreateGroupRequest(BaseModel):
    name: str
    description: str
    challenge_type: str
    target_value: float
    duration_days: int
    created_by: str
    creator_name: str
    is_private: bool = False


class JoinGroupRequest(BaseModel):
    user_id: str
    user_name: str


class SendMessageRequest(BaseModel):
    user_id: str
    user_name: str
    content: str


class ContributeRequest(BaseModel):
    user_id: str
    co2_saved: float
    receipts_added: int = 1
    description: Optional[str] = None


GROUP_CHALLENGES = [
    {
        "id": "weekly-warriors",
        "name": "Weekly Warriors",
        "description": "Save 50kg CO₂ as a team this week. Work together to reduce your collective carbon footprint!",
        "icon": "⚔️",
        "challenge_type": "co2_reduction",
        "target_value": 50,
        "duration_days": 7,
        "reward_tokens": 100,
        "difficulty": "Easy"
    },
    {
        "id": "meatless-squad",
        "name": "Meatless Squad",
        "description": "Go meatless for 5 consecutive days as a team. Each member must scan at least 1 meatless receipt per day.",
        "icon": "🥗",
        "challenge_type": "meatless_days",
        "target_value": 5,
        "duration_days": 7,
        "reward_tokens": 150,
        "difficulty": "Medium"
    },
    {
        "id": "scan-masters",
        "name": "Scan Masters",
        "description": "Collectively scan 100 receipts as a team. Build the habit of tracking every purchase!",
        "icon": "📸",
        "challenge_type": "scans",
        "target_value": 100,
        "duration_days": 14,
        "reward_tokens": 200,
        "difficulty": "Medium"
    },
    {
        "id": "carbon-crushers",
        "name": "Carbon Crushers",
        "description": "The ultimate challenge: Save 100kg CO₂ as a team in 30 days. Only for serious eco warriors!",
        "icon": "💪",
        "challenge_type": "co2_reduction",
        "target_value": 100,
        "duration_days": 30,
        "reward_tokens": 500,
        "difficulty": "Hard"
    },
    {
        "id": "local-legends",
        "name": "Local Legends",
        "description": "Buy only local products for a week. Support local businesses and reduce transport emissions!",
        "icon": "🏪",
        "challenge_type": "local_purchases",
        "target_value": 20,
        "duration_days": 7,
        "reward_tokens": 175,
        "difficulty": "Medium"
    },
    {
        "id": "zero-waste-warriors",
        "name": "Zero Waste Warriors",
        "description": "Reduce packaging waste by choosing unpackaged alternatives. Track 50 low-waste purchases!",
        "icon": "♻️",
        "challenge_type": "low_waste",
        "target_value": 50,
        "duration_days": 14,
        "reward_tokens": 250,
        "difficulty": "Hard"
    }
]


async def get_supabase_headers():
    if not SUPABASE_SERVICE_KEY:
        return None
    return {
        "apikey": SUPABASE_SERVICE_KEY,
        "Authorization": f"Bearer {SUPABASE_SERVICE_KEY}",
        "Content-Type": "application/json",
        "Prefer": "return=representation"
    }


async def create_notification(group_id: str, user_id: Optional[str], title: str, message: str, notification_type: str):
    """Create a notification in the database."""
    headers = await get_supabase_headers()
    if not headers:
        return
    
    try:
        async with httpx.AsyncClient(timeout=30.0) as client:
            await client.post(
                f"{SUPABASE_URL}/rest/v1/group_notifications",
                headers=headers,
                json={
                    "id": str(uuid.uuid4()),
                    "group_id": group_id,
                    "user_id": user_id,
                    "title": title,
                    "message": message,
                    "notification_type": notification_type,
                    "read": False,
                    "created_at": datetime.utcnow().isoformat()
                }
            )
    except Exception as e:
        logger.warning(f"Could not create notification: {e}")


async def create_activity(group_id: str, user_id: str, user_name: str, activity_type: str, description: str, value: float = None):
    """Log an activity in the group."""
    headers = await get_supabase_headers()
    if not headers:
        return
    
    try:
        async with httpx.AsyncClient(timeout=30.0) as client:
            await client.post(
                f"{SUPABASE_URL}/rest/v1/group_activities",
                headers=headers,
                json={
                    "id": str(uuid.uuid4()),
                    "group_id": group_id,
                    "user_id": user_id,
                    "user_name": user_name,
                    "activity_type": activity_type,
                    "description": description,
                    "value": value,
                    "created_at": datetime.utcnow().isoformat()
                }
            )
    except Exception as e:
        logger.warning(f"Could not create activity: {e}")


async def get_group_with_details(group_id: str) -> Optional[dict]:
    """Get full group details including members and activity."""
    headers = await get_supabase_headers()
    if not headers:
        return None
    
    try:
        async with httpx.AsyncClient(timeout=30.0) as client:
            # Get group
            response = await client.get(
                f"{SUPABASE_URL}/rest/v1/eco_groups",
                headers=headers,
                params={"id": f"eq.{group_id}"}
            )
            if response.status_code != 200 or not response.json():
                return None
            
            group = response.json()[0]
            
            # Get members
            members_resp = await client.get(
                f"{SUPABASE_URL}/rest/v1/group_members",
                headers=headers,
                params={"group_id": f"eq.{group_id}", "order": "contribution_co2.desc"}
            )
            members = []
            if members_resp.status_code == 200:
                for i, m in enumerate(members_resp.json()):
                    members.append(GroupMember(
                        user_id=m["user_id"],
                        name=m.get("name", "Member"),
                        contribution_co2=m.get("contribution_co2", 0) or 0,
                        receipts_count=m.get("receipts_count", 0) or 0,
                        joined_at=m.get("joined_at", ""),
                        rank=i + 1,
                        is_creator=m["user_id"] == group.get("created_by"),
                        last_active=m.get("last_active")
                    ))
            
            # Get recent activity
            activity_resp = await client.get(
                f"{SUPABASE_URL}/rest/v1/group_activities",
                headers=headers,
                params={"group_id": f"eq.{group_id}", "order": "created_at.desc", "limit": "10"}
            )
            activities = []
            if activity_resp.status_code == 200:
                for a in activity_resp.json():
                    activities.append(GroupActivity(
                        id=a["id"],
                        group_id=group_id,
                        user_id=a["user_id"],
                        user_name=a.get("user_name", "User"),
                        activity_type=a.get("activity_type", ""),
                        description=a.get("description", ""),
                        value=a.get("value"),
                        created_at=a.get("created_at", "")
                    ))
            
            # Calculate progress
            current = sum(m.contribution_co2 for m in members)
            target = group.get("target_value", 50)
            
            return {
                "id": group["id"],
                "name": group["name"],
                "description": group.get("description", ""),
                "icon": group.get("icon", "👥"),
                "created_by": group.get("created_by", ""),
                "created_at": group.get("created_at", ""),
                "challenge_type": group.get("challenge_type", "co2_reduction"),
                "target_value": target,
                "current_value": current,
                "progress": min(100, (current / target) * 100) if target > 0 else 0,
                "members": members,
                "member_count": len(members),
                "status": group.get("status", "active"),
                "ends_at": group.get("ends_at", ""),
                "reward_tokens": group.get("reward_tokens", 100),
                "recent_activity": activities,
                "is_private": group.get("is_private", False)
            }
    except Exception as e:
        logger.error(f"Could not fetch group: {e}")
    return None


@router.get("/available")
async def get_available_challenges():
    """Get challenge templates with detailed info."""
    return {
        "challenges": GROUP_CHALLENGES,
        "total": len(GROUP_CHALLENGES)
    }


@router.post("/create", response_model=Group)
async def create_group(request: CreateGroupRequest):
    """Create a new group with activity logging."""
    logger.info(f"Creating group: {request.name}")
    
    headers = await get_supabase_headers()
    if not headers:
        raise HTTPException(status_code=503, detail="Database not configured")
    
    group_id = str(uuid.uuid4())[:8]
    now = datetime.utcnow()
    ends_at = now + timedelta(days=request.duration_days)
    
    template = next((c for c in GROUP_CHALLENGES if c["challenge_type"] == request.challenge_type), GROUP_CHALLENGES[0])
    
    try:
        async with httpx.AsyncClient(timeout=30.0) as client:
            # Create group
            await client.post(
                f"{SUPABASE_URL}/rest/v1/eco_groups",
                headers=headers,
                json={
                    "id": group_id,
                    "name": request.name,
                    "description": request.description,
                    "icon": template.get("icon", "👥"),
                    "created_by": request.created_by,
                    "created_at": now.isoformat(),
                    "challenge_type": request.challenge_type,
                    "target_value": request.target_value,
                    "status": "active",
                    "ends_at": ends_at.isoformat(),
                    "reward_tokens": template.get("reward_tokens", 100),
                    "is_private": request.is_private
                }
            )
            
            # Add creator as first member
            await client.post(
                f"{SUPABASE_URL}/rest/v1/group_members",
                headers=headers,
                json={
                    "id": str(uuid.uuid4()),
                    "group_id": group_id,
                    "user_id": request.created_by,
                    "name": request.creator_name,
                    "contribution_co2": 0,
                    "receipts_count": 0,
                    "joined_at": now.isoformat(),
                    "last_active": now.isoformat()
                }
            )
    except Exception as e:
        logger.error(f"Create group error: {e}")
        raise HTTPException(status_code=500, detail=str(e))
    
    # Log activity
    await create_activity(
        group_id, request.created_by, request.creator_name,
        "group_created", f"Created group '{request.name}'"
    )
    
    # Fetch and return full group
    group_data = await get_group_with_details(group_id)
    return Group(**group_data)


@router.get("/{group_id}", response_model=Group)
async def get_group(group_id: str):
    """Get group with all details."""
    group_data = await get_group_with_details(group_id)
    if not group_data:
        raise HTTPException(status_code=404, detail="Group not found")
    return Group(**group_data)


@router.post("/{group_id}/join", response_model=Group)
async def join_group(group_id: str, request: JoinGroupRequest):
    """Join group with notifications."""
    headers = await get_supabase_headers()
    if not headers:
        raise HTTPException(status_code=503, detail="Database not configured")
    
    group_data = await get_group_with_details(group_id)
    if not group_data:
        raise HTTPException(status_code=404, detail="Group not found")
    
    if any(m.user_id == request.user_id for m in group_data["members"]):
        raise HTTPException(status_code=400, detail="Already a member")
    
    now = datetime.utcnow()
    
    try:
        async with httpx.AsyncClient(timeout=30.0) as client:
            await client.post(
                f"{SUPABASE_URL}/rest/v1/group_members",
                headers=headers,
                json={
                    "id": str(uuid.uuid4()),
                    "group_id": group_id,
                    "user_id": request.user_id,
                    "name": request.user_name,
                    "contribution_co2": 0,
                    "receipts_count": 0,
                    "joined_at": now.isoformat(),
                    "last_active": now.isoformat()
                }
            )
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
    
    # Log activity and notify
    await create_activity(
        group_id, request.user_id, request.user_name,
        "member_joined", f"{request.user_name} joined the team!"
    )
    await create_notification(
        group_id, None, "New Member!",
        f"{request.user_name} joined the challenge", "member_joined"
    )
    
    return Group(**await get_group_with_details(group_id))


@router.post("/{group_id}/contribute")
async def add_contribution(group_id: str, request: ContributeRequest):
    """Add contribution with activity logging."""
    headers = await get_supabase_headers()
    if not headers:
        raise HTTPException(status_code=503, detail="Database not configured")
    
    try:
        async with httpx.AsyncClient(timeout=30.0) as client:
            # Get current member data
            resp = await client.get(
                f"{SUPABASE_URL}/rest/v1/group_members",
                headers=headers,
                params={"group_id": f"eq.{group_id}", "user_id": f"eq.{request.user_id}"}
            )
            if resp.status_code != 200 or not resp.json():
                raise HTTPException(status_code=400, detail="Not a member")
            
            member = resp.json()[0]
            new_co2 = (member.get("contribution_co2", 0) or 0) + request.co2_saved
            new_receipts = (member.get("receipts_count", 0) or 0) + request.receipts_added
            
            # Update member
            await client.patch(
                f"{SUPABASE_URL}/rest/v1/group_members",
                headers=headers,
                params={"id": f"eq.{member['id']}"},
                json={
                    "contribution_co2": new_co2,
                    "receipts_count": new_receipts,
                    "last_active": datetime.utcnow().isoformat()
                }
            )
            
            # Check if challenge completed
            group_data = await get_group_with_details(group_id)
            if group_data and group_data["progress"] >= 100:
                await client.patch(
                    f"{SUPABASE_URL}/rest/v1/eco_groups",
                    headers=headers,
                    params={"id": f"eq.{group_id}"},
                    json={"status": "finished"}
                )
                await create_notification(
                    group_id, None, "🎉 Challenge Complete!",
                    f"Your team completed the challenge! +{group_data['reward_tokens']} ECO tokens", "challenge_complete"
                )
            
            # Log activity
            description = request.description or f"Contributed {request.co2_saved:.1f}kg CO₂"
            await create_activity(
                group_id, request.user_id, member.get("name", "User"),
                "contribution", description, request.co2_saved
            )
            
            return {
                "success": True,
                "contributed": request.co2_saved,
                "your_total": new_co2,
                "group_progress": group_data["progress"] if group_data else 0
            }
            
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Contribution error: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/{group_id}/messages")
async def get_messages(group_id: str, limit: int = 50):
    """Get group chat messages."""
    headers = await get_supabase_headers()
    if not headers:
        return {"messages": []}
    
    try:
        async with httpx.AsyncClient(timeout=30.0) as client:
            response = await client.get(
                f"{SUPABASE_URL}/rest/v1/group_messages",
                headers=headers,
                params={
                    "group_id": f"eq.{group_id}",
                    "order": "created_at.desc",
                    "limit": str(limit)
                }
            )
            if response.status_code == 200:
                messages = response.json()
                return {
                    "messages": [
                        GroupMessage(
                            id=m["id"],
                            group_id=group_id,
                            user_id=m["user_id"],
                            user_name=m.get("user_name", "User"),
                            message_type=m.get("message_type", "chat"),
                            content=m.get("content", ""),
                            created_at=m.get("created_at", ""),
                            metadata=m.get("metadata")
                        )
                        for m in reversed(messages)  # Reverse to chronological
                    ],
                    "count": len(messages)
                }
    except Exception as e:
        logger.error(f"Get messages error: {e}")
    
    return {"messages": [], "count": 0}


@router.post("/{group_id}/messages")
async def send_message(group_id: str, request: SendMessageRequest):
    """Send a chat message to the group."""
    headers = await get_supabase_headers()
    if not headers:
        raise HTTPException(status_code=503, detail="Database not configured")
    
    if not request.content.strip():
        raise HTTPException(status_code=400, detail="Message cannot be empty")
    
    message_id = str(uuid.uuid4())
    now = datetime.utcnow()
    
    try:
        async with httpx.AsyncClient(timeout=30.0) as client:
            await client.post(
                f"{SUPABASE_URL}/rest/v1/group_messages",
                headers=headers,
                json={
                    "id": message_id,
                    "group_id": group_id,
                    "user_id": request.user_id,
                    "user_name": request.user_name,
                    "message_type": "chat",
                    "content": request.content.strip(),
                    "created_at": now.isoformat()
                }
            )
            
            return GroupMessage(
                id=message_id,
                group_id=group_id,
                user_id=request.user_id,
                user_name=request.user_name,
                message_type="chat",
                content=request.content.strip(),
                created_at=now.isoformat()
            )
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/{group_id}/activity")
async def get_activity(group_id: str, limit: int = 20):
    """Get group activity feed."""
    headers = await get_supabase_headers()
    if not headers:
        return {"activities": []}
    
    try:
        async with httpx.AsyncClient(timeout=30.0) as client:
            response = await client.get(
                f"{SUPABASE_URL}/rest/v1/group_activities",
                headers=headers,
                params={
                    "group_id": f"eq.{group_id}",
                    "order": "created_at.desc",
                    "limit": str(limit)
                }
            )
            if response.status_code == 200:
                return {
                    "activities": [
                        GroupActivity(
                            id=a["id"],
                            group_id=group_id,
                            user_id=a["user_id"],
                            user_name=a.get("user_name", "User"),
                            activity_type=a.get("activity_type", ""),
                            description=a.get("description", ""),
                            value=a.get("value"),
                            created_at=a.get("created_at", "")
                        )
                        for a in response.json()
                    ]
                }
    except Exception as e:
        logger.error(f"Get activity error: {e}")
    
    return {"activities": []}


@router.get("/{group_id}/leaderboard")
async def get_group_leaderboard(group_id: str):
    """Get group member leaderboard."""
    group_data = await get_group_with_details(group_id)
    if not group_data:
        raise HTTPException(status_code=404, detail="Group not found")
    
    members = sorted(group_data["members"], key=lambda m: m.contribution_co2, reverse=True)
    
    return {
        "group_id": group_id,
        "group_name": group_data["name"],
        "leaderboard": [
            {
                "rank": i + 1,
                "name": m.name,
                "contribution_co2": round(m.contribution_co2, 2),
                "receipts_count": m.receipts_count,
                "is_creator": m.is_creator
            }
            for i, m in enumerate(members)
        ],
        "days_remaining": max(0, (datetime.fromisoformat(group_data["ends_at"].replace("Z", "+00:00")) - datetime.utcnow().replace(tzinfo=None)).days) if group_data.get("ends_at") else 0
    }


@router.get("/user/{user_id}")
async def get_user_groups(user_id: str):
    """Get user's groups with unread counts."""
    headers = await get_supabase_headers()
    if not headers:
        return {"active": [], "completed": []}
    
    try:
        async with httpx.AsyncClient(timeout=30.0) as client:
            # Get user's group memberships
            resp = await client.get(
                f"{SUPABASE_URL}/rest/v1/group_members",
                headers=headers,
                params={"user_id": f"eq.{user_id}", "select": "group_id"}
            )
            if resp.status_code != 200:
                return {"active": [], "completed": []}
            
            group_ids = [m["group_id"] for m in resp.json()]
            
            active = []
            completed = []
            
            for gid in group_ids:
                group_data = await get_group_with_details(gid)
                if group_data:
                    group = Group(**group_data)
                    if group.status == "active":
                        active.append(group)
                    else:
                        completed.append(group)
            
            return {"active": active, "completed": completed}
            
    except Exception as e:
        logger.error(f"Get user groups error: {e}")
    
    return {"active": [], "completed": []}


@router.get("/discover")
async def discover_groups(limit: int = 10):
    """Discover public groups."""
    headers = await get_supabase_headers()
    if not headers:
        return {"groups": []}
    
    try:
        async with httpx.AsyncClient(timeout=30.0) as client:
            response = await client.get(
                f"{SUPABASE_URL}/rest/v1/eco_groups",
                headers=headers,
                params={
                    "status": "eq.active",
                    "is_private": "eq.false",
                    "order": "created_at.desc",
                    "limit": str(limit)
                }
            )
            if response.status_code == 200:
                groups = response.json()
                result = []
                for g in groups:
                    # Get member count
                    members_resp = await client.get(
                        f"{SUPABASE_URL}/rest/v1/group_members",
                        headers=headers,
                        params={"group_id": f"eq.{g['id']}", "select": "contribution_co2"}
                    )
                    members = members_resp.json() if members_resp.status_code == 200 else []
                    current = sum(m.get("contribution_co2", 0) or 0 for m in members)
                    target = g.get("target_value", 50)
                    
                    result.append({
                        "id": g["id"],
                        "name": g["name"],
                        "description": g.get("description", ""),
                        "icon": g.get("icon", "👥"),
                        "members": len(members),
                        "progress": min(100, (current / target) * 100) if target > 0 else 0,
                        "reward": g.get("reward_tokens", 100),
                        "challenge_type": g.get("challenge_type", ""),
                        "ends_at": g.get("ends_at", "")
                    })
                
                return {"groups": result}
    except Exception as e:
        logger.error(f"Discover groups error: {e}")
    
    return {"groups": []}


@router.get("/health")
async def health():
    headers = await get_supabase_headers()
    return {
        "status": "healthy",
        "supabase_configured": headers is not None,
        "challenge_templates": len(GROUP_CHALLENGES)
    }
