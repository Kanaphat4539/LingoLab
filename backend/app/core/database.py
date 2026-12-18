import asyncio
import copy
import json
import uuid
from pathlib import Path
from typing import Any, Optional

from motor.motor_asyncio import AsyncIOMotorClient, AsyncIOMotorDatabase

from app.core.config import settings


def _matches_query(doc: dict[str, Any], query: dict[str, Any]) -> bool:
    for key, cond in query.items():
        if key == "$or":
            if not any(_matches_query(doc, sub) for sub in cond):
                return False
            continue
        val = doc.get(key)
        if isinstance(cond, dict):
            if "$in" in cond and val not in cond["$in"]:
                return False
            if "$ne" in cond and val == cond["$ne"]:
                return False
            if "$gte" in cond and (val is None or val < cond["$gte"]):
                return False
            if "$lte" in cond and (val is None or val > cond["$lte"]):
                return False
        else:
            if val != cond:
                return False
    return True


def _set_nested(doc: dict[str, Any], dotted_key: str, value: Any) -> None:
    parts = dotted_key.split(".")
    target = doc
    for part in parts[:-1]:
        if part not in target or not isinstance(target[part], dict):
            target[part] = {}
        target = target[part]
    target[parts[-1]] = value


def _inc_nested(doc: dict[str, Any], dotted_key: str, delta: float | int) -> None:
    parts = dotted_key.split(".")
    target = doc
    for part in parts[:-1]:
        if part not in target or not isinstance(target[part], dict):
            target[part] = {}
        target = target[part]
    last = parts[-1]
    target[last] = (target.get(last) or 0) + delta


class LocalCursor:
    def __init__(self, docs: list[dict[str, Any]]) -> None:
        self._docs = docs

    def sort(self, key_or_list: str | list[tuple[str, int]], direction: int = 1) -> "LocalCursor":
        if isinstance(key_or_list, str):
            specs = [(key_or_list, direction)]
        else:
            specs = list(key_or_list)
        for key, dir_val in reversed(specs):
            self._docs.sort(
                key=lambda d: (d.get(key) is None, d.get(key, "")),
                reverse=(dir_val < 0),
            )
        return self

    def limit(self, count: int) -> "LocalCursor":
        self._docs = self._docs[:count]
        return self

    async def to_list(self, length: Optional[int] = None) -> list[dict[str, Any]]:
        if length is None:
            return copy.deepcopy(self._docs)
        return copy.deepcopy(self._docs[:length])


class LocalCollection:
    def __init__(self, name: str, store: "LocalFallbackDB") -> None:
        self._name = name
        self._store = store

    @property
    def _items(self) -> list[dict[str, Any]]:
        return self._store.data.setdefault(self._name, [])

    async def find_one(self, query: Optional[dict[str, Any]] = None) -> Optional[dict[str, Any]]:
        q = query or {}
        for doc in self._items:
            if _matches_query(doc, q):
                return copy.deepcopy(doc)
        return None

    def find(self, query: Optional[dict[str, Any]] = None) -> LocalCursor:
        q = query or {}
        matched = [copy.deepcopy(d) for d in self._items if _matches_query(d, q)]
        return LocalCursor(matched)

    async def count_documents(self, query: Optional[dict[str, Any]] = None) -> int:
        q = query or {}
        return sum(1 for d in self._items if _matches_query(d, q))

    async def insert_one(self, doc: dict[str, Any]) -> Any:
        item = copy.deepcopy(doc)
        if "_id" not in item:
            item["_id"] = str(uuid.uuid4())
        self._items.append(item)
        await self._store.persist()

        class InsertResult:
            inserted_id = item["_id"]

        return InsertResult()

    async def insert_many(self, docs: list[dict[str, Any]]) -> Any:
        ids = []
        for doc in docs:
            item = copy.deepcopy(doc)
            if "_id" not in item:
                item["_id"] = str(uuid.uuid4())
            self._items.append(item)
            ids.append(item["_id"])
        await self._store.persist()

        class InsertManyResult:
            inserted_ids = ids

        return InsertManyResult()

    async def update_one(
        self, query: dict[str, Any], update: dict[str, Any], upsert: bool = False
    ) -> Any:
        matched_doc = None
        for doc in self._items:
            if _matches_query(doc, query):
                matched_doc = doc
                break

        if matched_doc is None and upsert:
            matched_doc = {"_id": query.get("_id", str(uuid.uuid4()))}
            for k, v in query.items():
                if not k.startswith("$") and not isinstance(v, dict):
                    matched_doc[k] = v
            self._items.append(matched_doc)

        if matched_doc is not None:
            if "$set" in update:
                for k, v in update["$set"].items():
                    _set_nested(matched_doc, k, copy.deepcopy(v))
            if "$inc" in update:
                for k, v in update["$inc"].items():
                    _inc_nested(matched_doc, k, v)
            if "$push" in update:
                for k, v in update["$push"].items():
                    arr = matched_doc.setdefault(k, [])
                    if isinstance(v, dict) and "$each" in v:
                        arr.extend(copy.deepcopy(v["$each"]))
                    else:
                        arr.append(copy.deepcopy(v))
            if "$addToSet" in update:
                for k, v in update["$addToSet"].items():
                    arr = matched_doc.setdefault(k, [])
                    if v not in arr:
                        arr.append(copy.deepcopy(v))
            await self._store.persist()

        class UpdateResult:
            matched_count = 1 if matched_doc is not None else 0
            modified_count = 1 if matched_doc is not None else 0

        return UpdateResult()

    async def create_index(self, *args: Any, **kwargs: Any) -> None:
        return None


class LocalFallbackDB:
    """MongoDB-compatible async local fallback database backed by JSON."""

    def __init__(self, file_path: Path) -> None:
        self.file_path = file_path
        self.file_path.parent.mkdir(parents=True, exist_ok=True)
        self._lock = asyncio.Lock()
        self.data: dict[str, list[dict[str, Any]]] = {
            "users": [],
            "questions": [],
            "study_sessions": [],
            "user_answers": [],
        }
        if self.file_path.exists():
            try:
                loaded = json.loads(self.file_path.read_text(encoding="utf-8"))
                if isinstance(loaded, dict):
                    self.data.update(loaded)
            except Exception:
                pass
        self.users = LocalCollection("users", self)
        self.questions = LocalCollection("questions", self)
        self.study_sessions = LocalCollection("study_sessions", self)
        self.user_answers = LocalCollection("user_answers", self)

    async def persist(self) -> None:
        async with self._lock:
            tmp_path = self.file_path.with_suffix(".tmp")
            tmp_path.write_text(
                json.dumps(self.data, ensure_ascii=False, indent=2),
                encoding="utf-8",
            )
            tmp_path.replace(self.file_path)


class DatabaseState:
    client: Optional[AsyncIOMotorClient] = None
    db: Any = None
    mode: str = "uninitialized"  # "mongodb" | "local_fallback"
    seeded: bool = False


db_state = DatabaseState()
_init_lock = asyncio.Lock()


async def connect_to_database() -> None:
    try:
        client = AsyncIOMotorClient(
            settings.MONGO_URI,
            serverSelectionTimeoutMS=5000,
            connectTimeoutMS=5000,
            maxPoolSize=10,
            minPoolSize=0,
            maxIdleTimeMS=60000,
        )
        await client.admin.command("ping")
        motor_db: AsyncIOMotorDatabase = client[settings.MONGO_DB_NAME]
        await motor_db.users.create_index("email", unique=True)
        await motor_db.study_sessions.create_index([("user_id", 1), ("status", 1)])
        await motor_db.user_answers.create_index([("user_id", 1), ("skill", 1)])
        db_state.client = client
        db_state.db = motor_db
        db_state.mode = "mongodb"
        print(f"[LingoLab DB] Connected to MongoDB ({settings.MONGO_DB_NAME})")
    except Exception as exc:
        fallback_path = settings.DATA_DIR / "local_db.json"
        db_state.client = None
        db_state.db = LocalFallbackDB(fallback_path)
        db_state.mode = "local_fallback"
        print(
            f"[LingoLab DB] MongoDB unavailable ({exc.__class__.__name__}) -> "
            f"Using persistent MongoDB-compatible fallback store at {fallback_path}"
        )


async def ensure_database_initialized() -> None:
    if db_state.db is not None and db_state.seeded:
        return
    async with _init_lock:
        if db_state.db is None:
            await connect_to_database()
        if not db_state.seeded:
            from app.services.seed import seed_initial_data

            await seed_initial_data()
            db_state.seeded = True


async def close_database() -> None:
    if db_state.client is not None:
        db_state.client.close()
    db_state.client = None
    db_state.db = None
    db_state.seeded = False


def get_db() -> Any:
    if db_state.db is None:
        raise RuntimeError("Database has not been initialized")
    return db_state.db
