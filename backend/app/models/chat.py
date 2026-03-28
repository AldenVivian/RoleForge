from __future__ import annotations

from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict


class ChatMessageResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    role: str  # "user" or "assistant"
    content: str
    created_at: datetime


class ChatSessionResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    user_id: UUID
    title: str | None = None
    context: str = "general"
    company_id: UUID | None = None
    job_id: UUID | None = None
    messages: list[ChatMessageResponse] = []
    created_at: datetime
    updated_at: datetime


class ChatSessionSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    title: str | None = None
    context: str = "general"
    updated_at: datetime


class ChatRequest(BaseModel):
    message: str
    session_id: str | None = None
    context: str = "general"
    company_slug: str | None = None
    job_id: str | None = None
