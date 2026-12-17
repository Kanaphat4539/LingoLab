from dataclasses import dataclass
from typing import Any
from fastapi import WebSocket


@dataclass(eq=False)
class ClientConnection:
    websocket: WebSocket
    device_type: str


class SyncConnectionManager:
    """Manages real-time Cross-Device Sync WebSocket connections per user."""

    def __init__(self) -> None:
        self._connections: dict[str, set[ClientConnection]] = {}

    async def connect(self, user_id: str, websocket: WebSocket, device_type: str) -> ClientConnection:
        await websocket.accept()
        conn = ClientConnection(websocket=websocket, device_type=device_type)
        self._connections.setdefault(user_id, set()).add(conn)
        return conn

    def disconnect(self, user_id: str, conn: ClientConnection) -> None:
        user_conns = self._connections.get(user_id)
        if user_conns and conn in user_conns:
            user_conns.remove(conn)
            if not user_conns:
                self._connections.pop(user_id, None)

    def active_devices(self, user_id: str) -> list[str]:
        conns = self._connections.get(user_id, set())
        return sorted({c.device_type for c in conns})

    def connection_count(self, user_id: str) -> int:
        return len(self._connections.get(user_id, set()))

    async def broadcast_to_user(self, user_id: str, payload: dict[str, Any]) -> None:
        conns = list(self._connections.get(user_id, set()))
        stale: list[ClientConnection] = []
        enriched = {
            **payload,
            "connected_devices": self.active_devices(user_id),
            "connection_count": len(conns),
        }
        for conn in conns:
            try:
                await conn.websocket.send_json(enriched)
            except Exception:
                stale.append(conn)
        for dead in stale:
            self.disconnect(user_id, dead)


sync_manager = SyncConnectionManager()
