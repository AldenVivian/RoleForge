from __future__ import annotations

from datetime import datetime
from decimal import Decimal
from uuid import UUID

from pydantic import BaseModel, ConfigDict


class StatusEntry(BaseModel):
    status: str
    changed_at: datetime
    note: str | None = None


class ApplicationCreate(BaseModel):
    job_id: UUID | None = None
    referral_request_id: UUID | None = None
    status: str = "saved"
    applied_via: str | None = None
    notes: str | None = None


class ApplicationUpdate(BaseModel):
    status: str | None = None
    notes: str | None = None
    next_follow_up: datetime | None = None
    note: str | None = None  # note for the status change entry


class ApplicationResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    user_id: UUID
    job_id: UUID | None = None
    referral_request_id: UUID | None = None
    status: str = "saved"
    match_score: Decimal | None = None
    ats_score: Decimal | None = None
    hiring_probability: Decimal | None = None
    applied_at: datetime | None = None
    applied_via: str | None = None
    notes: str | None = None
    status_history: list[StatusEntry] = []
    next_follow_up: datetime | None = None
    created_at: datetime | None = None
    updated_at: datetime | None = None

    # Joined fields (populated in list endpoints)
    job_title: str | None = None
    company_name: str | None = None
    company_normalized: str | None = None
    location: str | None = None
    salary_min_lpa: Decimal | None = None
    salary_max_lpa: Decimal | None = None


class PaginatedApplications(BaseModel):
    items: list[ApplicationResponse]
    total: int
    skip: int
    limit: int


class ApplicationStats(BaseModel):
    total: int = 0
    by_status: dict[str, int] = {}
    applied_this_week: int = 0
    interviews_scheduled: int = 0
    response_rate: Decimal | None = None
