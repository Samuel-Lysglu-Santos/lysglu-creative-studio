from datetime import datetime
from typing import Literal
from pydantic import BaseModel, EmailStr, Field, ConfigDict


class RegisterIn(BaseModel):
    email: EmailStr
    password: str = Field(min_length=12, max_length=128)


class LoginIn(BaseModel):
    email: EmailStr
    password: str


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    email: str
    created_at: datetime


class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


class ProjectCreate(BaseModel):
    name: str = Field(min_length=2, max_length=180)
    description: str = ""
    format: Literal["film", "series", "short", "commercial", "music-video"] = "film"


class ProjectPatch(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=180)
    description: str | None = None
    status: Literal["development", "preproduction", "production", "postproduction", "completed", "archived"] | None = None


class ProjectOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    name: str
    description: str
    format: str
    status: str
    created_at: datetime
    updated_at: datetime


class SceneCreate(BaseModel):
    title: str = Field(min_length=2, max_length=180)
    synopsis: str = ""
    prompt: str = ""
    sort_order: int = 0


class SceneOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    project_id: str
    title: str
    synopsis: str
    prompt: str
    sort_order: int
    status: str
    created_at: datetime


class ProviderSecretIn(BaseModel):
    api_key: str = Field(min_length=8, max_length=4000)
    label: str | None = Field(default=None, max_length=100)


class GenerationRequest(BaseModel):
    project_id: str
    scene_id: str | None = None
    provider: Literal["runway_dev", "kling_direct", "higgsfield"]
    model: str = Field(min_length=2, max_length=100)
    prompt: str = Field(min_length=5, max_length=22000)
    duration: int = Field(default=5, ge=3, le=45)
    resolution: Literal["480p", "720p", "1080p"] = "480p"
    aspect_ratio: Literal["21:9", "16:9", "4:3", "1:1", "3:4", "9:16"] = "16:9"
    image_uri: str | None = None
    quote_id: str | None = None


class QuoteOut(BaseModel):
    quote_id: str
    provider: str
    model: str
    estimated_credits: float | None
    estimated_usd: float | None
    pricing_source: str
    is_live_quote: bool
    expires_at: datetime
    requires_user_approval: bool = True


class GenerationOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    project_id: str
    scene_id: str | None
    provider: str
    model: str
    prompt: str
    settings_json: dict
    status: str
    provider_task_id: str | None
    result_url: str | None
    error_message: str | None
    actual_credits: float | None
    created_at: datetime
    updated_at: datetime