from typing import Literal, Optional
from pydantic import BaseModel, EmailStr, Field


DeviceType = Literal["desktop", "mobile"]
SkillType = Literal["listening", "reading", "grammar", "writing"]
ExamType = Literal["TOEIC", "EXIT_EXAM"]
StudyMode = Literal[
    "focus",
    "sprint_5m",
    "mock_test",
    "weakness_drill",
    "daily_quest",
    "boss_quest",
    "custom",
]
AvatarFrameType = Literal["petrol", "acid_gold", "berry_flame", "emerald_sync"]
BannerThemeType = Literal[
    "winter_peak",
    "petrol_aurora",
    "crimson_arena",
    "golden_mastery",
]
TitleBadgeType = Literal[
    "toeic_challenger",
    "grammar_tactician",
    "listening_ace",
    "reading_strategist",
    "streak_guardian",
    "exit_scholar",
]
MascotBuddyType = Literal["duo", "bear", "chibi"]


class UpdateProfileRequest(BaseModel):
    display_name: Optional[str] = Field(default=None, min_length=1, max_length=48)
    short_name: Optional[str] = Field(default=None, min_length=1, max_length=20)
    bio: Optional[str] = Field(default=None, max_length=140)
    avatar_url: Optional[str] = Field(default=None, max_length=300)
    avatar_frame: Optional[AvatarFrameType] = None
    banner_theme: Optional[BannerThemeType] = None
    title_badge: Optional[TitleBadgeType] = None
    target_toeic: Optional[int] = Field(default=None, ge=400, le=990)
    mascot_buddy: Optional[MascotBuddyType] = None


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class RegisterRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=4)
    display_name: Optional[str] = None


class GoogleAuthRequest(BaseModel):
    email: EmailStr = "alex.chen@university.edu"
    display_name: str = "Alex Chen"
    avatar_url: Optional[str] = None


class ChoiceItem(BaseModel):
    id: str
    text: str


class StartSessionRequest(BaseModel):
    module_id: Optional[str] = None
    skill: Optional[SkillType] = None
    mode: StudyMode = "focus"
    device_type: DeviceType = "desktop"
    question_count: int = Field(default=10, ge=3, le=20)


class HeartbeatRequest(BaseModel):
    session_id: str
    delta_sec: int = Field(default=10, ge=0, le=60)
    device_type: DeviceType = "desktop"
    current_index: Optional[int] = None
    status: Literal["active", "paused"] = "active"


class SubmitAnswerRequest(BaseModel):
    session_id: str
    question_id: str
    selected_choice: str
    time_spent_sec: int = Field(default=8, ge=0, le=600)
    device_type: DeviceType = "desktop"


class PowerUpRequest(BaseModel):
    session_id: str
    question_id: str
    powerup_type: Literal["50_50", "hint"]


class FinishSessionRequest(BaseModel):
    session_id: str
    device_type: DeviceType = "desktop"
