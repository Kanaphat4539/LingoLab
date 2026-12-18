from datetime import datetime, timezone
from typing import Any, Optional
import uuid
from fastapi import APIRouter, Depends, HTTPException, status

from app.core.database import db_state, get_db
from app.core.security import (
    create_access_token,
    get_current_user,
    hash_password,
    verify_password,
)
from app.models.schemas import (
    GoogleAuthRequest,
    LoginRequest,
    RegisterRequest,
    UpdateProfileRequest,
)
from app.services.sync_manager import sync_manager

router = APIRouter(prefix="/api/auth", tags=["auth"])


def serialize_user(user: dict[str, Any]) -> dict[str, Any]:
    desktop_sec = int(user.get("desktop_sec", 0))
    mobile_sec = int(user.get("mobile_sec", 0))
    display_name = user.get("display_name") or user["email"].split("@")[0].title()
    return {
        "id": str(user["_id"]),
        "email": user["email"],
        "display_name": display_name,
        "short_name": user.get("short_name") or display_name.split(" ")[0],
        "avatar_url": user.get("avatar_url") or "/images/avatar_1.png",
        "bio": user.get("bio")
        or "เก็บ XP ทุกวัน เป้าหมายพิชิต TOEIC & Exit Exam แบบซิงก์ทุกอุปกรณ์",
        "avatar_frame": user.get("avatar_frame") or "acid_gold",
        "banner_theme": user.get("banner_theme") or "winter_peak",
        "title_badge": user.get("title_badge") or "toeic_challenger",
        "mascot_buddy": user.get("mascot_buddy") or "duo",
        "level": int(user.get("level", 1)),
        "xp": int(user.get("xp", 0)),
        "daily_streak": int(user.get("daily_streak", 1)),
        "target_toeic": int(user.get("target_toeic", 750)),
        "desktop_sec": desktop_sec,
        "mobile_sec": mobile_sec,
        "total_sec": desktop_sec + mobile_sec,
        "today_sec": int(user.get("today_sec", 0)),
    }


async def find_resumable_session(user_id: str) -> Optional[dict[str, Any]]:
    db = get_db()
    sessions = (
        await db.study_sessions.find(
            {"user_id": user_id, "status": {"$in": ["active", "paused"]}}
        )
        .sort("updated_at", -1)
        .limit(1)
        .to_list(1)
    )
    if not sessions:
        return None
    sess = sessions[0]
    q_ids = sess.get("question_ids", [])
    curr_idx = int(sess.get("current_index", 0))
    if curr_idx >= len(q_ids) and len(q_ids) > 0:
        return None
    return {
        "id": str(sess["_id"]),
        "module_id": sess.get("module_id"),
        "title": sess.get("title", "Practice Quest"),
        "mode": sess.get("mode", "focus"),
        "status": sess.get("status", "active"),
        "device_type": sess.get("device_type", "desktop"),
        "duration_sec": int(sess.get("duration_sec", 0)),
        "current_index": curr_idx,
        "total_questions": len(q_ids),
        "hp_left": int(sess.get("hp_left", 3)),
        "combo": int(sess.get("combo", 0)),
        "xp_earned": int(sess.get("xp_earned", 0)),
        "updated_at": sess.get("updated_at"),
    }


@router.post("/login")
async def login(req: LoginRequest) -> dict[str, Any]:
    db = get_db()
    email = req.email.lower().strip()
    user = await db.users.find_one({"email": email})
    if not user or not verify_password(req.password, user.get("password_hash", "")):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="อีเมลหรือรหัสผ่านไม่ถูกต้อง (สำหรับบัญชีทดสอบใช้ alex.chen@university.edu / password123)",
        )
    token = create_access_token(str(user["_id"]), user["email"])
    active_session = await find_resumable_session(str(user["_id"]))
    return {
        "token": token,
        "user": serialize_user(user),
        "active_session": active_session,
        "db_mode": db_state.mode,
    }


@router.post("/register")
async def register(req: RegisterRequest) -> dict[str, Any]:
    db = get_db()
    email = req.email.lower().strip()
    existing = await db.users.find_one({"email": email})
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="อีเมลนี้ถูกใช้งานแล้ว กรุณาเข้าสู่ระบบ",
        )
    now = datetime.now(timezone.utc)
    display_name = (req.display_name or email.split("@")[0].replace(".", " ").title()).strip()
    user_id = f"user_{uuid.uuid4().hex[:10]}"
    new_user = {
        "_id": user_id,
        "email": email,
        "password_hash": hash_password(req.password),
        "google_id": None,
        "display_name": display_name,
        "short_name": display_name.split(" ")[0],
        "avatar_url": "/images/avatar_1.png",
        "bio": "เก็บ XP ทุกวัน เป้าหมายพิชิต TOEIC & Exit Exam แบบซิงก์ทุกอุปกรณ์",
        "avatar_frame": "acid_gold",
        "banner_theme": "winter_peak",
        "title_badge": "toeic_challenger",
        "mascot_buddy": "duo",
        "level": 1,
        "xp": 0,
        "daily_streak": 1,
        "last_study_date": now.strftime("%Y-%m-%d"),
        "target_toeic": 750,
        "desktop_sec": 0,
        "mobile_sec": 0,
        "today_sec": 0,
        "created_at": now.isoformat(),
    }
    await db.users.insert_one(new_user)
    token = create_access_token(user_id, email)
    return {
        "token": token,
        "user": serialize_user(new_user),
        "active_session": None,
        "db_mode": db_state.mode,
    }


@router.post("/google")
async def google_sign_in(req: GoogleAuthRequest) -> dict[str, Any]:
    db = get_db()
    email = req.email.lower().strip()
    user = await db.users.find_one({"email": email})
    if not user:
        now = datetime.now(timezone.utc)
        user_id = f"user_{uuid.uuid4().hex[:10]}"
        user = {
            "_id": user_id,
            "email": email,
            "password_hash": hash_password(uuid.uuid4().hex),
            "google_id": f"google_{uuid.uuid4().hex[:10]}",
            "display_name": req.display_name,
            "short_name": req.display_name.split(" ")[0],
            "avatar_url": req.avatar_url
            or f"https://api.dicebear.com/9.x/notionists/svg?seed={req.display_name}&backgroundColor=e8f158",
            "level": 1,
            "xp": 0,
            "daily_streak": 1,
            "last_study_date": now.strftime("%Y-%m-%d"),
            "target_toeic": 750,
            "desktop_sec": 0,
            "mobile_sec": 0,
            "today_sec": 0,
            "created_at": now.isoformat(),
        }
        await db.users.insert_one(user)
    token = create_access_token(str(user["_id"]), user["email"])
    active_session = await find_resumable_session(str(user["_id"]))
    return {
        "token": token,
        "user": serialize_user(user),
        "active_session": active_session,
        "db_mode": db_state.mode,
    }


@router.get("/me")
async def get_me(current_user: dict[str, Any] = Depends(get_current_user)) -> dict[str, Any]:
    active_session = await find_resumable_session(str(current_user["_id"]))
    return {
        "user": serialize_user(current_user),
        "active_session": active_session,
        "db_mode": db_state.mode,
    }


@router.patch("/profile")
async def update_profile(
    req: UpdateProfileRequest,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    db = get_db()
    user_id = str(current_user["_id"])
    updates: dict[str, Any] = {}

    if req.display_name is not None:
        cleaned_name = req.display_name.strip()
        if not cleaned_name:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="กรุณาระบุชื่อที่ใช้แสดง (Display Name)",
            )
        updates["display_name"] = cleaned_name
        if req.short_name is None:
            updates["short_name"] = cleaned_name.split(" ")[0][:20]

    if req.short_name is not None and req.short_name.strip():
        updates["short_name"] = req.short_name.strip()[:20]

    if req.bio is not None:
        updates["bio"] = req.bio.strip()

    if req.avatar_url is not None and req.avatar_url.strip():
        updates["avatar_url"] = req.avatar_url.strip()

    if req.avatar_frame is not None:
        updates["avatar_frame"] = req.avatar_frame

    if req.banner_theme is not None:
        updates["banner_theme"] = req.banner_theme

    if req.title_badge is not None:
        updates["title_badge"] = req.title_badge

    if req.target_toeic is not None:
        # Snap to 5-point TOEIC increments within 400..990
        snapped = max(400, min(990, round(req.target_toeic / 5) * 5))
        updates["target_toeic"] = snapped

    if req.mascot_buddy is not None:
        updates["mascot_buddy"] = req.mascot_buddy

    if updates:
        updates["updated_at"] = datetime.now(timezone.utc).isoformat()
        await db.users.update_one({"_id": user_id}, {"$set": updates})

    updated_user = await db.users.find_one({"_id": user_id}) or {
        **current_user,
        **updates,
    }
    serialized = serialize_user(updated_user)
    active_session = await find_resumable_session(user_id)

    await sync_manager.broadcast_to_user(
        user_id,
        {
            "type": "profile_updated",
            "user": serialized,
            "active_session": active_session,
            "timestamp": datetime.now(timezone.utc).isoformat(),
        },
    )

    return {
        "user": serialized,
        "active_session": active_session,
        "db_mode": db_state.mode,
    }
