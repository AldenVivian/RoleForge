from __future__ import annotations

from datetime import datetime, timezone
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from supabase import Client

from app.api.deps import get_current_user, get_supabase_admin
from app.models.application import (
    ApplicationCreate,
    ApplicationResponse,
    ApplicationStats,
    ApplicationUpdate,
    PaginatedApplications,
    StatusEntry,
)
from app.models.user import UserProfile
from app.services.ats_scorer import compute_ats_score
from app.services.hiring_probability import compute_hiring_probability
from app.services.matching import compute_match_score

router = APIRouter(prefix="/applications", tags=["applications"])

VALID_STATUSES = {
    "saved", "applied", "referred", "in_review",
    "interview", "offer", "rejected", "withdrawn",
}

VALID_TRANSITIONS: dict[str, set[str]] = {
    "saved": {"applied", "referred", "withdrawn"},
    "applied": {"in_review", "interview", "referred", "rejected", "withdrawn"},
    "referred": {"in_review", "interview", "rejected", "withdrawn"},
    "in_review": {"interview", "rejected", "withdrawn"},
    "interview": {"offer", "rejected", "withdrawn"},
    "offer": {"withdrawn"},
    "rejected": set(),
    "withdrawn": set(),
}


def _enrich_with_job(app_row: dict, job_data: dict | None) -> dict:
    """Merge job fields into application response."""
    if job_data:
        app_row["job_title"] = job_data.get("title")
        app_row["company_name"] = job_data.get("company_name")
        app_row["company_normalized"] = job_data.get("company_normalized")
        app_row["location"] = job_data.get("location")
        app_row["salary_min_lpa"] = job_data.get("salary_min_lpa")
        app_row["salary_max_lpa"] = job_data.get("salary_max_lpa")
    return app_row


@router.post("", response_model=ApplicationResponse, status_code=status.HTTP_201_CREATED)
async def create_application(
    body: ApplicationCreate,
    user: UserProfile = Depends(get_current_user),
    supabase: Client = Depends(get_supabase_admin),
):
    """Create a new application (save or apply to a job)."""
    if body.status not in VALID_STATUSES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid status. Must be one of: {', '.join(sorted(VALID_STATUSES))}",
        )

    now = datetime.now(timezone.utc).isoformat()
    initial_history = [{"status": body.status, "changed_at": now, "note": None}]

    insert_data: dict = {
        "user_id": str(user.id),
        "status": body.status,
        "applied_via": body.applied_via,
        "notes": body.notes,
        "status_history": initial_history,
    }

    if body.job_id:
        insert_data["job_id"] = str(body.job_id)
    if body.referral_request_id:
        insert_data["referral_request_id"] = str(body.referral_request_id)
    if body.status in ("applied", "referred"):
        insert_data["applied_at"] = now

    # Compute hiring probability if a job is linked
    job_data = None
    if body.job_id:
        job_result = (
            supabase.table("jobs")
            .select("*")
            .eq("id", str(body.job_id))
            .maybe_single()
            .execute()
        )
        if job_result and job_result.data:
            job_data = job_result.data
            profile = user.model_dump(mode="json")
            try:
                hp = await compute_hiring_probability(supabase, profile, job_data)
                insert_data["hiring_probability"] = hp["probability"]
            except Exception:
                pass  # Non-critical — skip if scoring fails
            try:
                match_result = await compute_match_score(None, profile, job_data, use_ai=False)
                insert_data["match_score"] = match_result["overall_score"]
            except Exception:
                pass
            try:
                ats_result = await compute_ats_score(None, profile, job_data)
                insert_data["ats_score"] = ats_result["ats_score"]
            except Exception:
                pass

    result = supabase.table("applications").insert(insert_data).execute()

    if not result.data:
        raise HTTPException(status_code=500, detail="Failed to create application")

    app_row = result.data[0]

    # Re-fetch job data with only the display fields for response enrichment
    display_job = None
    if job_data:
        display_job = {
            "title": job_data.get("title"),
            "company_name": job_data.get("company_name"),
            "company_normalized": job_data.get("company_normalized"),
            "location": job_data.get("location"),
            "salary_min_lpa": job_data.get("salary_min_lpa"),
            "salary_max_lpa": job_data.get("salary_max_lpa"),
        }

    return ApplicationResponse(**_enrich_with_job(app_row, display_job))


@router.get("", response_model=PaginatedApplications)
async def list_applications(
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    status_filter: str | None = Query(None, alias="status"),
    user: UserProfile = Depends(get_current_user),
    supabase: Client = Depends(get_supabase_admin),
):
    """List applications for the current user, optionally filtered by status."""
    query = (
        supabase.table("applications")
        .select("*, jobs(title, company_name, company_normalized, location, salary_min_lpa, salary_max_lpa)", count="exact")
        .eq("user_id", str(user.id))
        .order("updated_at", desc=True)
    )

    if status_filter and status_filter in VALID_STATUSES:
        query = query.eq("status", status_filter)

    result = query.range(skip, skip + limit - 1).execute()

    items = []
    for row in result.data or []:
        job_data = row.pop("jobs", None)
        items.append(ApplicationResponse(**_enrich_with_job(row, job_data)))

    return PaginatedApplications(
        items=items,
        total=result.count or 0,
        skip=skip,
        limit=limit,
    )


@router.get("/stats", response_model=ApplicationStats)
async def get_application_stats(
    user: UserProfile = Depends(get_current_user),
    supabase: Client = Depends(get_supabase_admin),
):
    """Get aggregated application statistics for the current user."""
    result = (
        supabase.table("applications")
        .select("status, applied_at")
        .eq("user_id", str(user.id))
        .execute()
    )

    rows = result.data or []
    total = len(rows)

    by_status: dict[str, int] = {}
    applied_this_week = 0
    interviews = 0
    responded = 0

    now = datetime.now(timezone.utc)
    week_ago = now.timestamp() - 7 * 24 * 3600

    for row in rows:
        s = row["status"]
        by_status[s] = by_status.get(s, 0) + 1

        if s == "interview":
            interviews += 1

        if s not in ("saved", "withdrawn"):
            responded_statuses = {"in_review", "interview", "offer", "rejected"}
            if s in responded_statuses:
                responded += 1

        applied_at = row.get("applied_at")
        if applied_at:
            try:
                ts = datetime.fromisoformat(applied_at.replace("Z", "+00:00")).timestamp()
                if ts > week_ago:
                    applied_this_week += 1
            except (ValueError, TypeError):
                pass

    applied_total = sum(
        by_status.get(s, 0)
        for s in ("applied", "referred", "in_review", "interview", "offer", "rejected")
    )
    response_rate = None
    if applied_total > 0:
        response_rate = round(responded / applied_total * 100, 1)

    return ApplicationStats(
        total=total,
        by_status=by_status,
        applied_this_week=applied_this_week,
        interviews_scheduled=interviews,
        response_rate=response_rate,
    )


@router.get("/{application_id}", response_model=ApplicationResponse)
async def get_application(
    application_id: UUID,
    user: UserProfile = Depends(get_current_user),
    supabase: Client = Depends(get_supabase_admin),
):
    """Get a single application by ID."""
    result = (
        supabase.table("applications")
        .select("*, jobs(title, company_name, company_normalized, location, salary_min_lpa, salary_max_lpa)")
        .eq("id", str(application_id))
        .eq("user_id", str(user.id))
        .maybe_single()
        .execute()
    )

    if not result or not result.data:
        raise HTTPException(status_code=404, detail="Application not found")

    row = result.data
    job_data = row.pop("jobs", None)
    return ApplicationResponse(**_enrich_with_job(row, job_data))


@router.put("/{application_id}", response_model=ApplicationResponse)
async def update_application(
    application_id: UUID,
    body: ApplicationUpdate,
    user: UserProfile = Depends(get_current_user),
    supabase: Client = Depends(get_supabase_admin),
):
    """Update an application's status, notes, or follow-up date."""
    # Fetch current application
    current = (
        supabase.table("applications")
        .select("*")
        .eq("id", str(application_id))
        .eq("user_id", str(user.id))
        .maybe_single()
        .execute()
    )

    if not current or not current.data:
        raise HTTPException(status_code=404, detail="Application not found")

    app_data = current.data
    update_fields: dict = {}

    # Status transition
    if body.status and body.status != app_data["status"]:
        if body.status not in VALID_STATUSES:
            raise HTTPException(
                status_code=400,
                detail=f"Invalid status. Must be one of: {', '.join(sorted(VALID_STATUSES))}",
            )

        allowed = VALID_TRANSITIONS.get(app_data["status"], set())
        if body.status not in allowed:
            raise HTTPException(
                status_code=400,
                detail=f"Cannot transition from '{app_data['status']}' to '{body.status}'. "
                       f"Allowed: {', '.join(sorted(allowed)) or 'none'}",
            )

        now = datetime.now(timezone.utc).isoformat()
        history = app_data.get("status_history") or []
        history.append({
            "status": body.status,
            "changed_at": now,
            "note": body.note,
        })

        update_fields["status"] = body.status
        update_fields["status_history"] = history

        if body.status in ("applied", "referred") and not app_data.get("applied_at"):
            update_fields["applied_at"] = now

    if body.notes is not None:
        update_fields["notes"] = body.notes

    if body.next_follow_up is not None:
        update_fields["next_follow_up"] = body.next_follow_up.isoformat()

    if not update_fields:
        raise HTTPException(status_code=400, detail="No fields to update")

    result = (
        supabase.table("applications")
        .update(update_fields)
        .eq("id", str(application_id))
        .eq("user_id", str(user.id))
        .execute()
    )

    if not result.data:
        raise HTTPException(status_code=500, detail="Failed to update application")

    # Re-fetch with job join
    updated = (
        supabase.table("applications")
        .select("*, jobs(title, company_name, company_normalized, location, salary_min_lpa, salary_max_lpa)")
        .eq("id", str(application_id))
        .maybe_single()
        .execute()
    )

    row = updated.data
    job_data = row.pop("jobs", None)
    return ApplicationResponse(**_enrich_with_job(row, job_data))
