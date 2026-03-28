from __future__ import annotations

from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict

NotificationType = Literal[
    "follow_up_reminder",
    "referral_accepted",
    "referral_declined",
    "new_match",
    "status_update",
]


class NotificationResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    user_id: UUID
    type: NotificationType
    title: str
    body: str | None = None
    metadata: dict = {}
    is_read: bool = False
    created_at: datetime | None = None


class PaginatedNotifications(BaseModel):
    items: list[NotificationResponse]
    total: int
    unread_count: int
