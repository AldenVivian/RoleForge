from __future__ import annotations

from datetime import date, datetime
from decimal import Decimal
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict

# Valid enum values for referral-related fields
ReferralChannel = Literal["linkedin_1st", "linkedin_2nd", "community"]
ReferralStatus = Literal[
    "identified", "message_drafted", "message_sent",
    "response_received", "referral_submitted", "interview_secured",
    "hired", "expired", "declined", "rejected",
]
WarmthTier = Literal["hot", "warm", "cool"]
MessageChannel = Literal["linkedin_dm", "email", "whatsapp"]
ResponseType = Literal["accepted", "declined", "no_response"]
TemplateType = Literal[
    "warm_1st_degree", "cold_2nd_degree", "alumni_network",
    "community_referrer", "follow_up_gentle", "follow_up_final",
]


# --- Referral Connections ---


class ConnectionCreate(BaseModel):
    first_name: str
    last_name: str
    email: str | None = None
    linkedin_profile_url: str | None = None
    current_company: str | None = None
    company_normalized: str | None = None
    current_title: str | None = None
    connected_on: date | None = None
    education: list[dict] = []
    past_companies: list[str] = []
    location: str | None = None
    import_source: str = "csv"


class ConnectionResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    user_id: UUID
    first_name: str
    last_name: str
    email: str | None = None
    linkedin_profile_url: str | None = None
    current_company: str | None = None
    company_normalized: str | None = None
    current_title: str | None = None
    connected_on: date | None = None
    education: list[dict] = []
    past_companies: list[str] = []
    location: str | None = None
    import_source: str = "csv"
    last_synced_at: datetime | None = None
    created_at: datetime | None = None


class PaginatedConnections(BaseModel):
    items: list[ConnectionResponse]
    total: int
    skip: int
    limit: int


class ImportStats(BaseModel):
    total_parsed: int = 0
    imported: int = 0
    skipped_duplicates: int = 0
    companies_matched: int = 0


# --- Extension Import ---


class ExtensionConnection(BaseModel):
    first_name: str
    last_name: str
    headline: str | None = None
    linkedin_profile_url: str
    connected_on: str | None = None


class ExtensionConnectionBatch(BaseModel):
    connections: list[ExtensionConnection]
    sync_id: str
    batch_number: int
    is_final: bool = False


class ExtensionImportResult(BaseModel):
    new: int = 0
    updated: int = 0
    total: int = 0
    companies_matched: int = 0


# --- Referrer Profiles ---


class ReferrerProfileCreate(BaseModel):
    company_name: str
    company_normalized: str | None = None
    job_title: str | None = None
    department: str | None = None
    display_name: str
    bio: str | None = None
    alma_mater: str | None = None
    work_email: str | None = None  # work email for company affiliation verification
    max_referrals_per_month: int = 5
    preferred_roles: list[str] = []
    preferred_experience_min: int = 0
    preferred_experience_max: int = 30


class ReferrerProfileUpdate(BaseModel):
    job_title: str | None = None
    department: str | None = None
    display_name: str | None = None
    bio: str | None = None
    is_active: bool | None = None
    max_referrals_per_month: int | None = None
    preferred_roles: list[str] | None = None
    preferred_experience_min: int | None = None
    preferred_experience_max: int | None = None


class ReferrerProfileResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    user_id: UUID
    company_name: str
    company_normalized: str
    job_title: str | None = None
    department: str | None = None
    display_name: str
    bio: str | None = None
    alma_mater: str | None = None
    is_active: bool = True
    work_email: str | None = None
    work_email_verified: bool = False
    max_referrals_per_month: int = 5
    referrals_this_month: int = 0
    preferred_roles: list[str] = []
    preferred_experience_min: int = 0
    preferred_experience_max: int = 30
    total_referrals_given: int = 0
    successful_referrals: int = 0
    created_at: datetime | None = None
    updated_at: datetime | None = None


# --- Warmth Scoring ---


class WarmthFactor(BaseModel):
    key: str
    label: str
    points: int


class WarmthResult(BaseModel):
    score: Decimal
    tier: WarmthTier
    factors: list[WarmthFactor] = []


# --- Referral Path Discovery ---


class ReferralPath(BaseModel):
    """A single referral path to a company."""

    channel: ReferralChannel
    contact_name: str
    contact_title: str | None = None
    contact_company: str | None = None
    connection_id: UUID | None = None
    referrer_profile_id: UUID | None = None
    intermediary_name: str | None = None  # for 2nd-degree
    warmth: WarmthResult
    shared_signals: list[str] = []  # "Alumni - IIT Bombay", "Same dept"


class DiscoveryResponse(BaseModel):
    company: str
    company_normalized: str
    total_paths: int
    paths: list[ReferralPath] = []


# --- Referral Requests ---


class StatusEntry(BaseModel):
    status: ReferralStatus
    changed_at: datetime
    note: str | None = None


class ReferralRequestCreate(BaseModel):
    target_company: str
    target_company_normalized: str | None = None
    target_job_id: UUID | None = None
    target_role_title: str | None = None
    connection_id: UUID | None = None
    referrer_profile_id: UUID | None = None
    referral_channel: ReferralChannel
    warmth_score: Decimal | None = None
    warmth_factors: list[WarmthFactor] = []
    intermediary_name: str | None = None


class ReferralRequestUpdate(BaseModel):
    status: ReferralStatus
    note: str | None = None


class ReferralRequestResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    user_id: UUID
    target_company: str
    target_company_normalized: str
    target_job_id: UUID | None = None
    target_role_title: str | None = None
    connection_id: UUID | None = None
    referrer_profile_id: UUID | None = None
    referral_channel: ReferralChannel
    warmth_score: Decimal | None = None
    warmth_factors: list[WarmthFactor] = []
    intermediary_name: str | None = None
    status: ReferralStatus = "identified"
    status_history: list[StatusEntry] = []
    message_sent_at: datetime | None = None
    message_channel: MessageChannel | None = None
    last_followed_up_at: datetime | None = None
    follow_up_count: int = 0
    next_follow_up_at: datetime | None = None
    response_received_at: datetime | None = None
    response_type: ResponseType | None = None
    referral_submitted_at: datetime | None = None
    interview_date: datetime | None = None
    outcome_notes: str | None = None
    decline_reason: str | None = None
    created_at: datetime | None = None
    updated_at: datetime | None = None

    # Joined fields (populated in some endpoints)
    contact_name: str | None = None
    contact_title: str | None = None


class PaginatedReferralRequests(BaseModel):
    items: list[ReferralRequestResponse]
    total: int
    skip: int
    limit: int


# --- Dashboard ---


class BulkStatusUpdate(BaseModel):
    """Bulk update status on multiple referral requests."""

    request_ids: list[UUID]
    status: ReferralStatus
    note: str | None = None


class BulkStatusResult(BaseModel):
    updated: int = 0
    failed: int = 0
    errors: list[str] = []


class ReferralDashboardStats(BaseModel):
    total_requests: int = 0
    by_status: dict[str, int] = {}
    total_connections: int = 0
    companies_with_connections: int = 0
    avg_warmth_score: Decimal | None = None
    follow_ups_due: int = 0


# --- Follow-ups ---


class FollowUpItem(BaseModel):
    request_id: UUID
    target_company: str
    target_role_title: str | None = None
    contact_name: str | None = None
    status: ReferralStatus
    next_follow_up_at: datetime
    follow_up_count: int
    days_overdue: int = 0


# --- Message Drafts ---


class MessageDraftGenerate(BaseModel):
    referral_request_id: UUID
    channel: MessageChannel = "linkedin_dm"
    template_type: TemplateType | None = None  # auto-selected if None
    is_follow_up: bool = False


class MessageDraftUpdate(BaseModel):
    message_body_edited: str


class MessageDraftRegenerate(BaseModel):
    feedback: str | None = None


class MessageDraftFinalize(BaseModel):
    sent_via: MessageChannel


class MessageDraftResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    referral_request_id: UUID
    user_id: UUID
    template_type: TemplateType
    subject_line: str | None = None
    message_body: str
    message_body_edited: str | None = None
    generation_context: dict = {}
    ai_provider: str | None = None
    ai_model: str | None = None
    is_finalized: bool = False
    sent_via: MessageChannel | None = None
    version: int = 1
    created_at: datetime | None = None


# --- Referrer Community (incoming requests) ---


class IncomingReferralRequest(BaseModel):
    """A referral request as seen by the target referrer."""

    model_config = ConfigDict(from_attributes=True)

    id: UUID
    user_id: UUID
    target_company: str
    target_role_title: str | None = None
    referral_channel: ReferralChannel
    warmth_score: Decimal | None = None
    status: ReferralStatus
    decline_reason: str | None = None
    created_at: datetime | None = None

    # Requester info (joined from profiles)
    requester_name: str | None = None
    requester_headline: str | None = None
    requester_skills: list[str] = []
    requester_experience: int | None = None
    requester_is_fresher: bool = False


DeclineReason = Literal[
    "not_hiring", "not_qualified", "at_capacity", "dont_know_role", "other",
]


class ReferrerRequestAction(BaseModel):
    """Accept or decline an incoming referral request."""

    action: Literal["accept", "decline"]
    note: str | None = None
    decline_reason: DeclineReason | None = None  # required when action == "decline"
