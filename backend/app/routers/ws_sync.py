from datetime import datetime, timezone
from typing import Any
from fastapi import APIRouter, Query, WebSocket, WebSocketDisconnect

from app.core.database import ensure_database_initialized, get_db
from app.core.security import decode_access_token
from app.routers.auth import find_resumable_session, serialize_user
from app.services.sync_manager import sync_manager

router = APIRouter(tags=["websocket"])


@router.websocket("/ws/sync")
async def websocket_sync_endpoint(
    websocket: WebSocket,
    token: str = Query(...),
    device: str = Query(default="desktop"),
) -> None:
    payload = decode_access_token(token)
    if not payload or "sub" not in payload:
        await websocket.close(code=4001)
        return

    await ensure_database_initialized()
    user_id = str(payload["sub"])
    device_type = "mobile" if device == "mobile" else "desktop"
    db = get_db()
    user = await db.users.find_one({"_id": user_id})
    if not user:
        await websocket.close(code=4004)
        return

    conn = await sync_manager.connect(user_id, websocket, device_type)

    try:
        # Immediately push live state across all connected devices for this user
        active_session = await find_resumable_session(user_id)
        await sync_manager.broadcast_to_user(
            user_id,
            {
                "type": "device_connected",
                "device": device_type,
                "user": serialize_user(user),
                "active_session": active_session,
                "timestamp": datetime.now(timezone.utc).isoformat(),
            },
        )

        while True:
            msg: dict[str, Any] = await websocket.receive_json()
            action = msg.get("type")

            if action == "ping":
                fresh_user = await db.users.find_one({"_id": user_id})
                fresh_sess = await find_resumable_session(user_id)
                pong_payload: dict[str, Any] = {
                    "type": "pong",
                    "connected_devices": sync_manager.active_devices(user_id),
                    "active_session": fresh_sess,
                    "timestamp": datetime.now(timezone.utc).isoformat(),
                }
                if fresh_user:
                    pong_payload["user"] = serialize_user(fresh_user)
                await websocket.send_json(pong_payload)

            elif action == "heartbeat":
                session_id = msg.get("session_id")
                delta = max(0, min(int(msg.get("delta_sec", 0)), 60))
                status_val = "paused" if msg.get("status") == "paused" else "active"
                curr_idx = msg.get("current_index")
                now = datetime.now(timezone.utc)
                dev_field = "mobile_sec" if device_type == "mobile" else "desktop_sec"

                if session_id:
                    sess = await db.study_sessions.find_one(
                        {"_id": session_id, "user_id": user_id}
                    )
                    if sess and sess.get("status") != "completed":
                        set_doc: dict[str, Any] = {
                            "device_type": device_type,
                            "status": status_val,
                            "last_active_at": now.isoformat(),
                            "updated_at": now.isoformat(),
                        }
                        if curr_idx is not None:
                            set_doc["current_index"] = int(curr_idx)
                        upd: dict[str, Any] = {"$set": set_doc}
                        if delta > 0:
                            upd["$inc"] = {"duration_sec": delta, dev_field: delta}
                        await db.study_sessions.update_one({"_id": session_id}, upd)

                if delta > 0:
                    await db.users.update_one(
                        {"_id": user_id},
                        {
                            "$inc": {"today_sec": delta, dev_field: delta},
                            "$set": {"last_study_date": now.strftime("%Y-%m-%d")},
                        },
                    )

                fresh_user = await db.users.find_one({"_id": user_id})
                fresh_sess = await find_resumable_session(user_id)
                if fresh_user:
                    await sync_manager.broadcast_to_user(
                        user_id,
                        {
                            "type": "heartbeat_sync",
                            "source_device": device_type,
                            "user": serialize_user(fresh_user),
                            "active_session": fresh_sess,
                            "timestamp": now.isoformat(),
                        },
                    )

    except WebSocketDisconnect:
        pass
    except Exception:
        pass
    finally:
        sync_manager.disconnect(user_id, conn)
        fresh_user = await db.users.find_one({"_id": user_id})
        fresh_sess = await find_resumable_session(user_id)
        if fresh_user:
            await sync_manager.broadcast_to_user(
                user_id,
                {
                    "type": "device_disconnected",
                    "user": serialize_user(fresh_user),
                    "active_session": fresh_sess,
                    "timestamp": datetime.now(timezone.utc).isoformat(),
                },
            )
