from typing import Any
from fastapi import APIRouter, Depends

from app.core.database import db_state, get_db
from app.core.security import get_current_user
from app.routers.auth import find_resumable_session, serialize_user
from app.services.evaluator import EXAM_MODULES, compute_skill_analytics
from app.services.sync_manager import sync_manager

router = APIRouter(prefix="/api/analytics", tags=["analytics"])


@router.get("/hub")
async def get_quest_hub_data(
    current_user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    db = get_db()
    user_id = str(current_user["_id"])
    user_data = serialize_user(current_user)
    active_session = await find_resumable_session(user_id)

    answers = await db.user_answers.find({"user_id": user_id}).to_list(1000)
    analytics = compute_skill_analytics(answers)
    all_questions = await db.questions.find({}).to_list(200)

    q_count_by_module: dict[str, int] = {}
    for q in all_questions:
        mid = q.get("module_id", "mixed")
        q_count_by_module[mid] = q_count_by_module.get(mid, 0) + 1

    modules_payload = []
    for mod in EXAM_MODULES:
        sk = mod["skill"]
        mastery_pct = analytics["skill_mastery"].get(sk, 70)
        modules_payload.append(
            {
                **mod,
                "mastery_pct": mastery_pct,
                "question_count": q_count_by_module.get(mod["id"], 4),
            }
        )

    # Dynamic weekly study hours incorporating baseline + new study time
    extra_hours = max(0.0, (user_data["total_sec"] - (24 * 3600 + 15 * 60)) / 3600.0)
    weekly_hours = round(12.4 + extra_hours, 1) if user_data["total_sec"] >= 3600 else round(user_data["total_sec"] / 3600.0, 1)

    return {
        "user": user_data,
        "active_session": active_session,
        "weekly_hours": weekly_hours,
        "weekly_growth_pct": 17,
        "weakest": analytics["weakest"],
        "skill_mastery": analytics["skill_mastery"],
        "modules": modules_payload,
        "connected_devices": sync_manager.active_devices(user_id),
        "db_mode": db_state.mode,
    }


@router.get("/dashboard")
async def get_dashboard_analytics(
    current_user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    db = get_db()
    user_id = str(current_user["_id"])
    user_data = serialize_user(current_user)
    active_session = await find_resumable_session(user_id)

    answers = await db.user_answers.find({"user_id": user_id}).to_list(1000)
    analytics = compute_skill_analytics(answers)

    recent_docs = (
        await db.study_sessions.find({"user_id": user_id})
        .sort("updated_at", -1)
        .limit(6)
        .to_list(6)
    )
    recent_sessions = [
        {
            "id": str(s["_id"]),
            "title": s.get("title", "Practice Session"),
            "device_type": s.get("device_type", "desktop"),
            "duration_sec": int(s.get("duration_sec", 0)),
            "xp_earned": int(s.get("xp_earned", 0)),
            "status": s.get("status", "completed"),
            "updated_at": s.get("updated_at"),
        }
        for s in recent_docs
        if int(s.get("duration_sec", 0)) > 0 or int(s.get("xp_earned", 0)) > 0
    ][:3]

    today_min = max(5, round(user_data["today_sec"] / 60))
    daily_activity = [
        {"day": "Mon", "short": "M", "desktop_min": 42, "mobile_min": 35, "is_today": False},
        {"day": "Tue", "short": "T", "desktop_min": 48, "mobile_min": 24, "is_today": False},
        {"day": "Wed", "short": "W", "desktop_min": 30, "mobile_min": 30, "is_today": False},
        {
            "day": "Thu",
            "short": "T",
            "desktop_min": max(45, 45 + max(0, today_min - 18)),
            "mobile_min": 42,
            "is_today": True,
        },
        {"day": "Fri", "short": "F", "desktop_min": 36, "mobile_min": 27, "is_today": False},
        {"day": "Sat", "short": "S", "desktop_min": 42, "mobile_min": 48, "is_today": False},
        {"day": "Sun", "short": "S", "desktop_min": 30, "mobile_min": 18, "is_today": False},
    ]

    return {
        "user": user_data,
        "active_session": active_session,
        "estimated_toeic": analytics["estimated_toeic"],
        "toeic_delta": analytics["toeic_delta"],
        "toeic_pct": round((analytics["estimated_toeic"] / 990) * 100),
        "exit_readiness": analytics["exit_readiness"],
        "exit_threshold": analytics["exit_threshold"],
        "ready_to_pass": analytics["ready_to_pass"],
        "skill_mastery": analytics["skill_mastery"],
        "weakest": analytics["weakest"],
        "daily_activity": daily_activity,
        "recent_sessions": recent_sessions,
        "connected_devices": sync_manager.active_devices(user_id),
        "db_mode": db_state.mode,
    }
