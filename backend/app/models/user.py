from __future__ import annotations

from datetime import datetime
from decimal import Decimal
from uuid import UUID

from pydantic import BaseModel, ConfigDict


class Education(BaseModel):
    degree: str
    college: str
    year: int | None = None
    gpa: Decimal | None = None


class WorkExperience(BaseModel):
    title: str
    company: str
    from_date: str | None = None
    to_date: str | None = None
    description: str | None = None


class Project(BaseModel):
    name: str
    description: str | None = None
    tech_stack: list[str] = []
    url: str | None = None
    duration: str | None = None


class Internship(BaseModel):
    title: str
    company: str
    from_date: str | None = None
    to_date: str | None = None
    description: str | None = None


class Certification(BaseModel):
    name: str
    issuer: str | None = None
    year: int | None = None
    url: str | None = None


class Preferences(BaseModel):
    desired_role: str | None = None
    min_salary_lpa: Decimal | None = None
    locations: list[str] = []
    remote_ok: bool = False
    company_types: list[str] = []


class UserProfile(BaseModel):
    """User profile as stored in the profiles table."""

    model_config = ConfigDict(from_attributes=True)

    id: UUID
    email: str
    full_name: str | None = None
    phone: str | None = None
    location_city: str | None = None
    years_experience: int = 0
    is_fresher: bool = False
    skills: list[str] = []
    education: list[Education] = []
    work_experience: list[WorkExperience] = []
    resume_url: str | None = None
    resume_parsed: dict | None = None
    preferences: Preferences | None = None
    projects: list[Project] = []
    internships: list[Internship] = []
    certifications: list[Certification] = []
    linkedin_profile_url: str | None = None
    linkedin_connected: bool = False
    connections_count: int = 0
    is_referrer: bool = False
    created_at: datetime | None = None
    updated_at: datetime | None = None


class ProfileCreate(BaseModel):
    """Fields for initial profile creation (after signup)."""

    full_name: str
    phone: str | None = None
    location_city: str | None = None
    years_experience: int = 0
    is_fresher: bool = False
    skills: list[str] = []
    education: list[Education] = []
    work_experience: list[WorkExperience] = []
    projects: list[Project] = []
    internships: list[Internship] = []
    certifications: list[Certification] = []
    preferences: Preferences | None = None
    linkedin_profile_url: str | None = None


class ProfileUpdate(BaseModel):
    """Fields that can be updated on an existing profile."""

    full_name: str | None = None
    phone: str | None = None
    location_city: str | None = None
    years_experience: int | None = None
    is_fresher: bool | None = None
    skills: list[str] | None = None
    education: list[Education] | None = None
    work_experience: list[WorkExperience] | None = None
    projects: list[Project] | None = None
    internships: list[Internship] | None = None
    certifications: list[Certification] | None = None
    preferences: Preferences | None = None
    linkedin_profile_url: str | None = None
