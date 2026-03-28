from __future__ import annotations

from datetime import datetime
from decimal import Decimal
from uuid import UUID

from pydantic import BaseModel, ConfigDict


class InterviewExperience(BaseModel):
    role: str
    difficulty: str = ""  # "Easy", "Medium", "Hard"
    questions: list[str] = []
    experience: str = ""
    outcome: str | None = None
    date: str | None = None


class SalaryInsight(BaseModel):
    role: str
    min_lpa: Decimal | None = None
    max_lpa: Decimal | None = None
    median_lpa: Decimal | None = None
    sample_size: int = 0


class CompanyResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    name: str
    name_normalized: str
    slug: str | None = None
    logo_url: str | None = None
    glassdoor_rating: Decimal | None = None
    glassdoor_url: str | None = None
    interview_experiences: list[InterviewExperience] = []
    salary_insights: list[SalaryInsight] = []
    pros: list[str] = []
    cons: list[str] = []
    employee_count_range: str | None = None
    industry: str | None = None
    hiring_activity: str | None = None  # "high", "medium", "low"
    last_scraped_at: datetime | None = None
    created_at: datetime | None = None


class CompanyListResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    name: str
    name_normalized: str
    slug: str | None = None
    logo_url: str | None = None
    glassdoor_rating: Decimal | None = None
    industry: str | None = None
    hiring_activity: str | None = None
    employee_count_range: str | None = None


class PaginatedCompanies(BaseModel):
    items: list[CompanyListResponse]
    total: int
    skip: int
    limit: int
