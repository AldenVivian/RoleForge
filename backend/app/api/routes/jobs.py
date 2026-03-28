from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query
from supabase import Client

from app.api.deps import get_ai_provider, get_current_user, get_supabase_admin
from app.models.job import (
    ATSScoreResponse,
    HiringProbabilityResponse,
    JobFilters,
    JobResponse,
    MatchDetails,
    MatchedJobResponse,
    PaginatedJobs,
    PaginatedMatchedJobs,
    PrioritizedJobResponse,
    PrioritizedJobsList,
    ProbabilitySignals,
)
from app.models.user import UserProfile
from app.services.ai.base import AIProvider
from app.services.ats_scorer import compute_ats_score
from app.services.hiring_probability import compute_hiring_probability, get_prioritized_jobs
from app.services.matching import compute_match_score, get_matched_jobs

router = APIRouter()


@router.get("/jobs/{job_id}", response_model=JobResponse)
async def get_job(
    job_id: str,
    user: UserProfile = Depends(get_current_user),
    supabase: Client = Depends(get_supabase_admin),
):
    """Get a single job by ID."""
    result = (
        supabase.table("jobs")
        .select("*")
        .eq("id", job_id)
        .eq("is_active", True)
        .maybe_single()
        .execute()
    )

    if not result.data:
        raise HTTPException(status_code=404, detail="Job not found")

    return JobResponse(**result.data)


@router.get("/jobs", response_model=PaginatedJobs)
async def list_jobs(
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    location: str | None = None,
    salary_min_lpa: float | None = None,
    salary_max_lpa: float | None = None,
    experience_min: int | None = None,
    experience_max: int | None = None,
    is_remote: bool | None = None,
    is_fresher: bool | None = None,
    search: str | None = None,
    user: UserProfile = Depends(get_current_user),
    supabase: Client = Depends(get_supabase_admin),
):
    """List jobs with filters and pagination."""
    query = supabase.table("jobs").select("*", count="exact").eq("is_active", True)

    if location:
        query = query.ilike("location", f"%{location}%")
    if salary_min_lpa is not None:
        query = query.gte("salary_max_lpa", salary_min_lpa)
    if salary_max_lpa is not None:
        query = query.lte("salary_min_lpa", salary_max_lpa)
    if experience_min is not None:
        query = query.lte("experience_min", experience_min)
    if experience_max is not None:
        query = query.gte("experience_max", experience_max)
    if is_remote is not None:
        query = query.eq("is_remote", is_remote)
    if is_fresher:
        query = query.lte("experience_min", 0)
    if search:
        query = query.or_(f"title.ilike.%{search}%,company_name.ilike.%{search}%")

    query = query.order("posted_at", desc=True).range(skip, skip + limit - 1)
    result = query.execute()

    return PaginatedJobs(
        items=[JobResponse(**row) for row in (result.data or [])],
        total=result.count or 0,
        skip=skip,
        limit=limit,
    )


@router.post("/jobs/match", response_model=PaginatedMatchedJobs)
async def match_jobs(
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=50),
    user: UserProfile = Depends(get_current_user),
    supabase: Client = Depends(get_supabase_admin),
    ai: AIProvider | None = Depends(get_ai_provider),
):
    """Get personalized job matches for the current user."""
    profile = user.model_dump(mode="json")
    result = await get_matched_jobs(ai, supabase, profile, skip=skip, limit=limit)

    items = []
    for job_data in result["items"]:
        match_details = job_data.pop("match_details", None)
        match_score = job_data.pop("match_score", 0)
        # Remove embedding from response
        job_data.pop("embedding", None)
        items.append(
            MatchedJobResponse(
                **{k: v for k, v in job_data.items() if k in MatchedJobResponse.model_fields},
                match_score=match_score,
                match_details=MatchDetails(**match_details) if match_details else None,
            )
        )

    return PaginatedMatchedJobs(
        items=items,
        total=result["total"],
        skip=skip,
        limit=limit,
    )


@router.get("/jobs/{job_id}/match-score", response_model=MatchedJobResponse)
async def get_job_match_score(
    job_id: str,
    user: UserProfile = Depends(get_current_user),
    supabase: Client = Depends(get_supabase_admin),
    ai: AIProvider | None = Depends(get_ai_provider),
):
    """Get match score for a specific job against the current user's profile."""
    result = (
        supabase.table("jobs")
        .select("*")
        .eq("id", job_id)
        .eq("is_active", True)
        .maybe_single()
        .execute()
    )

    if not result.data:
        raise HTTPException(status_code=404, detail="Job not found")

    job = result.data
    profile = user.model_dump(mode="json")
    use_ai = ai is not None
    score = await compute_match_score(ai, profile, job, use_ai=use_ai)

    job.pop("embedding", None)
    return MatchedJobResponse(
        **{k: v for k, v in job.items() if k in MatchedJobResponse.model_fields},
        match_score=score["overall_score"],
        match_details=MatchDetails(**score),
    )


@router.get("/jobs/fresher", response_model=PaginatedJobs)
async def list_fresher_jobs(
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    location: str | None = None,
    search: str | None = None,
    user: UserProfile = Depends(get_current_user),
    supabase: Client = Depends(get_supabase_admin),
):
    """List jobs suitable for freshers (experience_min <= 1 or NULL)."""
    query = supabase.table("jobs").select("*", count="exact").eq("is_active", True)

    # Fresher-friendly: experience_min is 0, 1, or NULL
    query = query.or_("experience_min.lte.1,experience_min.is.null")

    if location:
        query = query.ilike("location", f"%{location}%")
    if search:
        query = query.or_(f"title.ilike.%{search}%,company_name.ilike.%{search}%")

    query = query.order("posted_at", desc=True).range(skip, skip + limit - 1)
    result = query.execute()

    return PaginatedJobs(
        items=[JobResponse(**row) for row in (result.data or [])],
        total=result.count or 0,
        skip=skip,
        limit=limit,
    )


@router.get("/jobs/{job_id}/ats-score", response_model=ATSScoreResponse)
async def get_ats_score(
    job_id: str,
    user: UserProfile = Depends(get_current_user),
    supabase: Client = Depends(get_supabase_admin),
    ai: AIProvider | None = Depends(get_ai_provider),
):
    """Get ATS compatibility score for the user's resume against a specific job."""
    result = (
        supabase.table("jobs")
        .select("*")
        .eq("id", job_id)
        .eq("is_active", True)
        .maybe_single()
        .execute()
    )

    if not result.data:
        raise HTTPException(status_code=404, detail="Job not found")

    job = result.data
    profile = user.model_dump(mode="json")
    score = await compute_ats_score(ai, profile, job)
    return ATSScoreResponse(**score)


@router.get("/jobs/{job_id}/hiring-probability", response_model=HiringProbabilityResponse)
async def get_hiring_probability(
    job_id: str,
    user: UserProfile = Depends(get_current_user),
    supabase: Client = Depends(get_supabase_admin),
):
    """Get hiring probability score for a specific job."""
    result = (
        supabase.table("jobs")
        .select("*")
        .eq("id", job_id)
        .eq("is_active", True)
        .maybe_single()
        .execute()
    )

    if not result.data:
        raise HTTPException(status_code=404, detail="Job not found")

    profile = user.model_dump(mode="json")
    hp = await compute_hiring_probability(supabase, profile, result.data)
    return HiringProbabilityResponse(
        probability=hp["probability"],
        signals=ProbabilitySignals(**hp["signals"]),
        referral_tier=hp["referral_tier"],
        summary=hp["summary"],
        recommendation=hp["recommendation"],
    )


@router.post("/jobs/prioritized", response_model=PrioritizedJobsList)
async def get_prioritized(
    limit: int = Query(5, ge=1, le=20),
    user: UserProfile = Depends(get_current_user),
    supabase: Client = Depends(get_supabase_admin),
):
    """Get top jobs ranked by hiring probability — the 'focus on these' list."""
    profile = user.model_dump(mode="json")
    jobs = await get_prioritized_jobs(supabase, profile, limit=limit)

    items = []
    for j in jobs:
        signals = j.pop("probability_signals", None)
        items.append(
            PrioritizedJobResponse(
                **{k: v for k, v in j.items() if k in PrioritizedJobResponse.model_fields},
                probability_signals=ProbabilitySignals(**signals) if signals else None,
            )
        )

    return PrioritizedJobsList(items=items, total=len(items))
