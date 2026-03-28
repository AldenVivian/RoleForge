from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query
from supabase import Client

from app.api.deps import get_current_user, get_supabase_admin
from app.models.company import (
    CompanyListResponse,
    CompanyResponse,
    InterviewExperience,
    PaginatedCompanies,
    SalaryInsight,
)
from app.models.job import JobResponse, PaginatedJobs
from app.models.user import UserProfile

router = APIRouter()


@router.get("/companies", response_model=PaginatedCompanies)
async def list_companies(
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    search: str | None = None,
    user: UserProfile = Depends(get_current_user),
    supabase: Client = Depends(get_supabase_admin),
):
    """List companies with optional search and pagination."""
    query = supabase.table("companies").select("*", count="exact")

    if search:
        query = query.or_(f"name.ilike.%{search}%,name_normalized.ilike.%{search}%")

    query = query.order("name").range(skip, skip + limit - 1)
    result = query.execute()

    return PaginatedCompanies(
        items=[CompanyListResponse(**row) for row in (result.data or [])],
        total=result.count or 0,
        skip=skip,
        limit=limit,
    )


@router.get("/companies/{slug}/insights", response_model=CompanyResponse)
async def get_company_insights(
    slug: str,
    user: UserProfile = Depends(get_current_user),
    supabase: Client = Depends(get_supabase_admin),
):
    """Get full company insights by slug."""
    result = (
        supabase.table("companies")
        .select("*")
        .eq("slug", slug)
        .maybe_single()
        .execute()
    )

    if not result.data:
        # Try matching by name_normalized (slug might be the normalized name)
        result = (
            supabase.table("companies")
            .select("*")
            .eq("name_normalized", slug.replace("-", " "))
            .maybe_single()
            .execute()
        )

    if not result.data:
        raise HTTPException(status_code=404, detail="Company not found")

    data = result.data

    # Parse JSONB fields into typed models
    interview_experiences = []
    for exp in (data.get("interview_experiences") or []):
        if isinstance(exp, dict):
            interview_experiences.append(InterviewExperience(**exp))

    salary_insights = []
    for insight in (data.get("salary_insights") or []):
        if isinstance(insight, dict):
            salary_insights.append(SalaryInsight(**insight))

    data["interview_experiences"] = interview_experiences
    data["salary_insights"] = salary_insights

    return CompanyResponse(**data)


@router.get("/companies/{slug}/jobs", response_model=PaginatedJobs)
async def get_company_jobs(
    slug: str,
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    user: UserProfile = Depends(get_current_user),
    supabase: Client = Depends(get_supabase_admin),
):
    """List active jobs for a specific company."""
    # Resolve slug to company_normalized
    company_result = (
        supabase.table("companies")
        .select("name_normalized")
        .eq("slug", slug)
        .maybe_single()
        .execute()
    )

    company_normalized = slug.replace("-", " ")
    if company_result.data:
        company_normalized = company_result.data["name_normalized"]

    query = (
        supabase.table("jobs")
        .select("*", count="exact")
        .eq("company_normalized", company_normalized)
        .eq("is_active", True)
        .order("posted_at", desc=True)
        .range(skip, skip + limit - 1)
    )
    result = query.execute()

    return PaginatedJobs(
        items=[JobResponse(**row) for row in (result.data or [])],
        total=result.count or 0,
        skip=skip,
        limit=limit,
    )
