from __future__ import annotations

from datetime import datetime
from decimal import Decimal
from uuid import UUID

from pydantic import BaseModel, ConfigDict


class JobResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    title: str
    company_name: str
    company_normalized: str | None = None
    location: str | None = None
    is_remote: bool = False
    salary_min_lpa: Decimal | None = None
    salary_max_lpa: Decimal | None = None
    ctc_breakup: dict | None = None
    description: str | None = None
    requirements: list[str] = []
    skills_required: list[str] = []
    experience_min: int | None = None
    experience_max: int | None = None
    source: str
    source_url: str | None = None
    posted_at: datetime | None = None
    scraped_at: datetime | None = None
    is_active: bool = True
    created_at: datetime | None = None


class JobFilters(BaseModel):
    location: str | None = None
    salary_min_lpa: Decimal | None = None
    salary_max_lpa: Decimal | None = None
    experience_min: int | None = None
    experience_max: int | None = None
    is_remote: bool | None = None
    is_fresher: bool | None = None
    search: str | None = None


class PaginatedJobs(BaseModel):
    items: list[JobResponse]
    total: int
    skip: int
    limit: int


# --- Match score models ---


class CategoryScores(BaseModel):
    skills: int = 0
    experience: int = 0
    location: int = 0
    salary: int = 0


class MatchDetails(BaseModel):
    overall_score: int = 0
    category_scores: CategoryScores = CategoryScores()
    strengths: list[str] = []
    gaps: list[str] = []
    summary: str = ""


class MatchedJobResponse(JobResponse):
    """Job response enriched with match score."""

    match_score: int = 0
    match_details: MatchDetails | None = None


class PaginatedMatchedJobs(BaseModel):
    items: list[MatchedJobResponse]
    total: int
    skip: int
    limit: int


# --- ATS score models ---


class ATSSuggestion(BaseModel):
    priority: str  # "high", "medium", "low"
    action: str


class SectionScores(BaseModel):
    skills_match: int = 0
    experience_relevance: int = 0
    education_fit: int = 0
    keyword_optimization: int = 0


class ATSScoreResponse(BaseModel):
    ats_score: int = 0
    keyword_coverage: int = 0
    section_scores: SectionScores = SectionScores()
    missing_keywords: list[str] = []
    suggestions: list[ATSSuggestion] = []
    summary: str = ""


# --- Hiring probability models ---


class ProbabilitySignals(BaseModel):
    match_score: int = 0
    referral_warmth: int = 0
    company_responsiveness: int = 0
    role_competitiveness: int = 0


class HiringProbabilityResponse(BaseModel):
    probability: int = 0
    signals: ProbabilitySignals = ProbabilitySignals()
    referral_tier: str = "none"  # "hot", "warm", "cool", "none"
    summary: str = ""
    recommendation: str = ""


class PrioritizedJobResponse(JobResponse):
    """Job enriched with hiring probability data."""

    hiring_probability: int = 0
    probability_signals: ProbabilitySignals | None = None
    referral_tier: str = "none"
    probability_summary: str = ""
    probability_recommendation: str = ""


class PrioritizedJobsList(BaseModel):
    items: list[PrioritizedJobResponse]
    total: int
