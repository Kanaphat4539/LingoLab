from datetime import datetime, timezone
import random
from typing import Any, Optional
import uuid
from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.schemas import (
    FinishSessionRequest,
    HeartbeatRequest,
    PowerUpRequest,
    StartSessionRequest,
    SubmitAnswerRequest,
)
from app.routers.auth import find_resumable_session, serialize_user
from app.services.evaluator import (
    EXAM_MODULES,
    calculate_combo_multiplier,
    calculate_xp_award,
    compute_skill_analytics,
    xp_to_level,
)
from app.services.sync_manager import sync_manager

router = APIRouter(prefix="/api/sessions", tags=["sessions"])


def _sanitize_question(q: dict[str, Any]) -> dict[str, Any]:
    return {
        "id": str(q["_id"]),
        "module_id": q.get("module_id"),
        "exam_type": q.get("exam_type"),
        "skill": q.get("skill"),
        "sub_category": q.get("sub_category"),
        "badge_label": q.get("badge_label"),
        "passage": q.get("passage"),
        "highlights": q.get("highlights", []),
        "prompt": q.get("prompt"),
        "audio_url": q.get("audio_url"),
        "audio_transcript": q.get("audio_transcript"),
        "audio_duration_sec": q.get("audio_duration_sec"),
        "choices": q.get("choices", []),
    }


async def _hydrate_session(sess: dict[str, Any]) -> dict[str, Any]:
    db = get_db()
    q_ids = sess.get("question_ids", [])
    all_qs = await db.questions.find({"_id": {"$in": q_ids}}).to_list(len(q_ids) + 5)
    q_map = {str(q["_id"]): q for q in all_qs}
    ordered_qs = [_sanitize_question(q_map[qid]) for qid in q_ids if qid in q_map]

    return {
        "id": str(sess["_id"]),
        "user_id": sess["user_id"],
        "module_id": sess.get("module_id"),
        "title": sess.get("title", "Practice Quest"),
        "mode": sess.get("mode", "focus"),
        "status": sess.get("status", "active"),
        "device_type": sess.get("device_type", "desktop"),
        "duration_sec": int(sess.get("duration_sec", 0)),
        "desktop_sec": int(sess.get("desktop_sec", 0)),
        "mobile_sec": int(sess.get("mobile_sec", 0)),
        "current_index": int(sess.get("current_index", 0)),
        "total_questions": len(ordered_qs),
        "hp_left": int(sess.get("hp_left", 3)),
        "combo": int(sess.get("combo", 0)),
        "max_combo": int(sess.get("max_combo", 0)),
        "xp_earned": int(sess.get("xp_earned", 0)),
        "correct_count": int(sess.get("correct_count", 0)),
        "used_powerups": sess.get("used_powerups", []),
        "powerup_effects": sess.get("powerup_effects", {}),
        "answered_items": sess.get("answered_items", []),
        "questions": ordered_qs,
        "updated_at": sess.get("updated_at"),
    }


async def _broadcast_user_sync(user_id: str, event_name: str = "sync_state") -> None:
    db = get_db()
    user = await db.users.find_one({"_id": user_id})
    if not user:
        return
    active_sess = await find_resumable_session(user_id)
    await sync_manager.broadcast_to_user(
        user_id,
        {
            "type": event_name,
            "user": serialize_user(user),
            "active_session": active_sess,
            "timestamp": datetime.now(timezone.utc).isoformat(),
        },
    )


@router.get("/active")
async def get_active_session(
    session_id: Optional[str] = Query(default=None),
    current_user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    db = get_db()
    user_id = str(current_user["_id"])
    if session_id:
        sess = await db.study_sessions.find_one({"_id": session_id, "user_id": user_id})
    else:
        found = (
            await db.study_sessions.find(
                {"user_id": user_id, "status": {"$in": ["active", "paused"]}}
            )
            .sort("updated_at", -1)
            .limit(1)
            .to_list(1)
        )
        sess = found[0] if found else None

    if not sess:
        return {"session": None}
    return {"session": await _hydrate_session(sess)}


@router.post("/start")
async def start_session(
    req: StartSessionRequest,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    db = get_db()
    user_id = str(current_user["_id"])
    now = datetime.now(timezone.utc)

    # Determine target questions & session title
    query: dict[str, Any] = {}
    title = "Arena 01: TOEIC Listening & Grammar"

    if req.mode == "weakness_drill":
        ans_history = await db.user_answers.find({"user_id": user_id}).to_list(500)
        analytics = compute_skill_analytics(ans_history)
        weak_skill = analytics["weakest"]["skill"]
        weak_label = analytics["weakest"]["label"]
        query["skill"] = weak_skill
        title = f"Weakness Drill: {weak_label}"
    elif req.module_id:
        query["module_id"] = req.module_id
        mod = next((m for m in EXAM_MODULES if m["id"] == req.module_id), None)
        title = mod["title"] if mod else "Exam Module Quest"
    elif req.skill:
        query["skill"] = req.skill
        title = f"{req.skill.title()} Practice Quest"
    elif req.mode == "boss_quest":
        title = "Arena 01: TOEIC Listening & Reading"
    elif req.mode == "daily_quest":
        title = "Daily Mixed Quest"
    elif req.mode == "sprint_5m":
        title = "5-Minute Speed Sprint"
    elif req.mode == "mock_test":
        title = "TOEIC & Exit Mock Test"

    candidates = await db.questions.find(query).to_list(100)
    if not candidates:
        candidates = await db.questions.find({}).to_list(100)

    desired_count = 5 if req.mode == "sprint_5m" else min(req.question_count, len(candidates))
    desired_count = max(1, min(desired_count, len(candidates)))

    # Keep Listening Q1 ("Where did Ms. Tanaka...") first for boss_quest / part1_2_audio for faithful Stitch demo experience
    prioritized = sorted(
        candidates,
        key=lambda q: (0 if str(q["_id"]) == "q_listen_01" else 1, random.random()),
    )
    selected_qs = prioritized[:desired_count]
    q_ids = [str(q["_id"]) for q in selected_qs]

    # Mark any previous unfinished sessions as completed/closed so only 1 live session stays active
    prev_open = await db.study_sessions.find(
        {"user_id": user_id, "status": {"$in": ["active", "paused"]}}
    ).to_list(20)
    for old_s in prev_open:
        await db.study_sessions.update_one(
            {"_id": old_s["_id"]},
            {"$set": {"status": "completed", "updated_at": now.isoformat()}},
        )

    sess_id = f"sess_{uuid.uuid4().hex[:10]}"
    sess_doc = {
        "_id": sess_id,
        "user_id": user_id,
        "module_id": req.module_id or "mixed",
        "title": title,
        "mode": req.mode,
        "status": "active",
        "device_type": req.device_type,
        "duration_sec": 0,
        "desktop_sec": 0,
        "mobile_sec": 0,
        "question_ids": q_ids,
        "current_index": 0,
        "hp_left": 3,
        "combo": 0,
        "max_combo": 0,
        "xp_earned": 0,
        "correct_count": 0,
        "used_powerups": [],
        "powerup_effects": {},
        "answered_items": [],
        "last_active_at": now.isoformat(),
        "updated_at": now.isoformat(),
        "created_at": now.isoformat(),
    }
    await db.study_sessions.insert_one(sess_doc)
    await _broadcast_user_sync(user_id, "session_started")
    return {"session": await _hydrate_session(sess_doc)}


@router.post("/heartbeat")
async def session_heartbeat(
    req: HeartbeatRequest,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    db = get_db()
    user_id = str(current_user["_id"])
    sess = await db.study_sessions.find_one({"_id": req.session_id, "user_id": user_id})
    if not sess:
        raise HTTPException(status_code=404, detail="Session not found")

    now = datetime.now(timezone.utc)
    delta = max(0, min(req.delta_sec, 60)) if sess.get("status") != "completed" else 0
    device_field = "mobile_sec" if req.device_type == "mobile" else "desktop_sec"

    set_fields: dict[str, Any] = {
        "device_type": req.device_type,
        "status": req.status if sess.get("status") != "completed" else "completed",
        "last_active_at": now.isoformat(),
        "updated_at": now.isoformat(),
    }
    if req.current_index is not None:
        set_fields["current_index"] = req.current_index

    update_ops: dict[str, Any] = {"$set": set_fields}
    if delta > 0:
        update_ops["$inc"] = {
            "duration_sec": delta,
            device_field: delta,
        }
        await db.users.update_one(
            {"_id": user_id},
            {
                "$inc": {
                    "today_sec": delta,
                    device_field: delta,
                },
                "$set": {"last_study_date": now.strftime("%Y-%m-%d")},
            },
        )

    await db.study_sessions.update_one({"_id": req.session_id}, update_ops)
    await _broadcast_user_sync(user_id, "heartbeat_sync")

    updated_sess = await db.study_sessions.find_one({"_id": req.session_id})
    updated_user = await db.users.find_one({"_id": user_id})
    return {
        "ok": True,
        "duration_sec": int(updated_sess.get("duration_sec", 0)) if updated_sess else 0,
        "status": updated_sess.get("status", "active") if updated_sess else "active",
        "user": serialize_user(updated_user) if updated_user else serialize_user(current_user),
    }


@router.post("/powerup")
async def use_powerup(
    req: PowerUpRequest,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    db = get_db()
    user_id = str(current_user["_id"])
    sess = await db.study_sessions.find_one({"_id": req.session_id, "user_id": user_id})
    if not sess:
        raise HTTPException(status_code=404, detail="Session not found")

    question = await db.questions.find_one({"_id": req.question_id})
    if not question:
        raise HTTPException(status_code=404, detail="Question not found")

    effects: dict[str, Any] = sess.get("powerup_effects", {})
    q_effect: dict[str, Any] = effects.get(req.question_id, {})

    if req.powerup_type == "50_50":
        if "50_50" in sess.get("used_powerups", []) and "eliminated" not in q_effect:
            raise HTTPException(status_code=400, detail="ไอเทม 50/50 ถูกใช้ไปแล้วในด่านนี้")
        wrong_ids = [
            c["id"]
            for c in question.get("choices", [])
            if c["id"] != question.get("correct_choice")
        ]
        eliminated = q_effect.get("eliminated") or random.sample(
            wrong_ids, k=min(2, len(wrong_ids))
        )
        q_effect["eliminated"] = eliminated
    else:
        if "hint" in sess.get("used_powerups", []) and "hint" not in q_effect:
            raise HTTPException(status_code=400, detail="ไอเทม Hint ถูกใช้ไปแล้วในด่านนี้")
        q_effect["hint"] = question.get("hint") or "Focus on the highlighted keywords in the prompt."

    effects[req.question_id] = q_effect
    await db.study_sessions.update_one(
        {"_id": req.session_id},
        {
            "$addToSet": {"used_powerups": req.powerup_type},
            "$set": {
                "powerup_effects": effects,
                "updated_at": datetime.now(timezone.utc).isoformat(),
            },
        },
    )
    await _broadcast_user_sync(user_id, "powerup_used")
    updated = await db.study_sessions.find_one({"_id": req.session_id})
    return {
        "powerup_type": req.powerup_type,
        "effect": q_effect,
        "used_powerups": updated.get("used_powerups", []) if updated else [req.powerup_type],
    }


@router.post("/answer")
async def submit_answer(
    req: SubmitAnswerRequest,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    db = get_db()
    user_id = str(current_user["_id"])
    sess = await db.study_sessions.find_one({"_id": req.session_id, "user_id": user_id})
    if not sess:
        raise HTTPException(status_code=404, detail="Session not found")

    question = await db.questions.find_one({"_id": req.question_id})
    if not question:
        raise HTTPException(status_code=404, detail="Question not found")

    now = datetime.now(timezone.utc)
    correct_choice = question["correct_choice"]
    is_correct = req.selected_choice == correct_choice

    prev_combo = int(sess.get("combo", 0))
    new_combo = (prev_combo + 1) if is_correct else 0
    max_combo = max(int(sess.get("max_combo", 0)), new_combo)
    hp_left = int(sess.get("hp_left", 3)) if is_correct else max(0, int(sess.get("hp_left", 3)) - 1)

    is_boss = sess.get("mode") == "boss_quest"
    xp_awarded = calculate_xp_award(is_correct, new_combo, is_boss_quest=is_boss)
    multiplier = calculate_combo_multiplier(new_combo) if is_correct else 1

    choices_map = {c["id"]: c["text"] for c in question.get("choices", [])}
    answered_record = {
        "question_id": str(question["_id"]),
        "prompt": question.get("prompt"),
        "skill": question.get("skill"),
        "sub_category": question.get("sub_category"),
        "selected_choice": req.selected_choice,
        "selected_text": choices_map.get(req.selected_choice, req.selected_choice),
        "correct_choice": correct_choice,
        "correct_text": choices_map.get(correct_choice, correct_choice),
        "is_correct": is_correct,
        "xp_awarded": xp_awarded,
        "explanation": question.get("explanation", ""),
    }

    # Record into user_answers collection for Weakness Detection & TOEIC Analytics
    await db.user_answers.insert_one(
        {
            "_id": f"ans_{uuid.uuid4().hex[:10]}",
            "user_id": user_id,
            "session_id": req.session_id,
            "question_id": str(question["_id"]),
            "skill": question.get("skill"),
            "sub_category": question.get("sub_category"),
            "exam_type": question.get("exam_type"),
            "selected_choice": req.selected_choice,
            "correct_choice": correct_choice,
            "is_correct": is_correct,
            "xp_awarded": xp_awarded,
            "time_spent_sec": req.time_spent_sec,
            "answered_at": now.isoformat(),
        }
    )

    q_ids = sess.get("question_ids", [])
    already_answered_ids = {item["question_id"] for item in sess.get("answered_items", [])}
    next_index = int(sess.get("current_index", 0))
    if str(question["_id"]) not in already_answered_ids:
        next_index = min(len(q_ids), next_index + 1)

    is_finished = next_index >= len(q_ids) or hp_left <= 0
    new_status = "completed" if is_finished else "active"

    await db.study_sessions.update_one(
        {"_id": req.session_id},
        {
            "$set": {
                "combo": new_combo,
                "max_combo": max_combo,
                "hp_left": hp_left,
                "current_index": next_index,
                "device_type": req.device_type,
                "status": new_status,
                "last_active_at": now.isoformat(),
                "updated_at": now.isoformat(),
            },
            "$inc": {
                "xp_earned": xp_awarded,
                "correct_count": 1 if is_correct else 0,
            },
            "$push": {"answered_items": answered_record},
        },
    )

    if xp_awarded > 0:
        fresh_user = await db.users.find_one({"_id": user_id})
        new_total_xp = int((fresh_user or current_user).get("xp", 0)) + xp_awarded
        new_level = max(int((fresh_user or current_user).get("level", 1)), xp_to_level(new_total_xp))
        await db.users.update_one(
            {"_id": user_id},
            {"$set": {"xp": new_total_xp, "level": new_level}},
        )

    await _broadcast_user_sync(user_id, "answer_submitted")

    return {
        "is_correct": is_correct,
        "selected_choice": req.selected_choice,
        "correct_choice": correct_choice,
        "correct_text": answered_record["correct_text"],
        "xp_awarded": xp_awarded,
        "combo": new_combo,
        "max_combo": max_combo,
        "multiplier": multiplier,
        "hp_left": hp_left,
        "explanation": question.get("explanation", ""),
        "next_index": next_index,
        "total_questions": len(q_ids),
        "session_completed": is_finished,
    }


@router.post("/finish")
async def finish_session(
    req: FinishSessionRequest,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    db = get_db()
    user_id = str(current_user["_id"])
    sess = await db.study_sessions.find_one({"_id": req.session_id, "user_id": user_id})
    if not sess:
        raise HTTPException(status_code=404, detail="Session not found")

    now = datetime.now(timezone.utc)
    await db.study_sessions.update_one(
        {"_id": req.session_id},
        {
            "$set": {
                "status": "completed",
                "device_type": req.device_type,
                "updated_at": now.isoformat(),
            }
        },
    )
    await _broadcast_user_sync(user_id, "session_completed")
    return await get_session_result(session_id=req.session_id, current_user=current_user)


@router.get("/result")
async def get_session_result(
    session_id: Optional[str] = Query(default=None),
    current_user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    db = get_db()
    user_id = str(current_user["_id"])
    sess = None
    if session_id:
        sess = await db.study_sessions.find_one({"_id": session_id, "user_id": user_id})

    if not sess:
        recent = (
            await db.study_sessions.find({"user_id": user_id, "status": "completed"})
            .sort("updated_at", -1)
            .limit(1)
            .to_list(1)
        )
        sess = recent[0] if recent else None

    if not sess:
        return {"result": None}

    answered_items: list[dict[str, Any]] = sess.get("answered_items", [])
    # If seeded session has empty answered_items, hydrate sample review items from its question_ids
    if not answered_items and sess.get("question_ids"):
        qs = await db.questions.find({"_id": {"$in": sess["question_ids"]}}).to_list(20)
        also_q_gram = await db.questions.find_one({"_id": "q_gram_01"})
        if also_q_gram and all(str(q["_id"]) != "q_gram_01" for q in qs):
            qs.insert(0, also_q_gram)
        for idx, q in enumerate(qs):
            c_map = {c["id"]: c["text"] for c in q.get("choices", [])}
            corr = q["correct_choice"]
            is_ok = idx != 0  # Show 1 realistic mistake review item on seeded review
            wrong_pick = next((c["id"] for c in q.get("choices", []) if c["id"] != corr), "A")
            pick = corr if is_ok else wrong_pick
            answered_items.append(
                {
                    "question_id": str(q["_id"]),
                    "prompt": q.get("prompt"),
                    "skill": q.get("skill"),
                    "sub_category": q.get("sub_category"),
                    "selected_choice": pick,
                    "selected_text": c_map.get(pick, pick),
                    "correct_choice": corr,
                    "correct_text": c_map.get(corr, corr),
                    "is_correct": is_ok,
                    "xp_awarded": 30 if is_ok else 0,
                    "explanation": q.get("explanation", ""),
                }
            )

    total_answered = len(answered_items) or max(1, len(sess.get("question_ids", [])))
    correct_cnt = (
        sum(1 for a in answered_items if a.get("is_correct"))
        if sess.get("answered_items")
        else int(sess.get("correct_count", total_answered - 1))
    )
    accuracy = round((correct_cnt / max(1, total_answered)) * 100)

    fresh_user = await db.users.find_one({"_id": user_id})
    return {
        "result": {
            "session_id": str(sess["_id"]),
            "title": sess.get("title", "Arena 01: TOEIC Listening & Grammar Sprint"),
            "mode": sess.get("mode", "focus"),
            "device_type": sess.get("device_type", "desktop"),
            "duration_sec": int(sess.get("duration_sec", 0)),
            "accuracy": accuracy,
            "xp_earned": int(sess.get("xp_earned", 0)),
            "max_combo": max(1, int(sess.get("max_combo", 1))),
            "total_answered": len(answered_items),
            "incorrect_count": sum(1 for a in answered_items if not a.get("is_correct")),
            "items": answered_items,
            "updated_at": sess.get("updated_at"),
        },
        "user": serialize_user(fresh_user or current_user),
    }
