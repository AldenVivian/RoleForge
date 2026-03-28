from __future__ import annotations

from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query, UploadFile, File
from supabase import Client

from app.api.deps import get_current_user, get_supabase_admin
from app.models.referral import (
    BulkStatusResult,
    BulkStatusUpdate,
    ConnectionResponse,
    DiscoveryResponse,
    ExtensionConnectionBatch,
    ExtensionImportResult,
    FollowUpItem,
    ImportStats,
    PaginatedConnections,
    PaginatedReferralRequests,
    ReferralDashboardStats,
    ReferralPath,
    ReferralRequestCreate,
    ReferralRequestResponse,
    ReferralRequestUpdate,
    ReferrerProfileCreate,
    ReferrerProfileResponse,
    ReferrerProfileUpdate,
    WarmthResult,
)
from app.models.user import UserProfile
from app.services.company_normalizer import normalize as normalize_company
from app.services.linkedin_service import import_connections_csv
from app.services.referral_tracking_service import (
    ALL_STATUSES,
    record_follow_up,
    update_request_status,
)
from app.services.warmth_scoring import compute_warmth

router = APIRouter()


# ── Connections ─────────────────────────────────────────────


@router.post("/referrals/connections/import/csv", response_model=ImportStats)
async def import_csv(
    file: UploadFile = File(...),
    user: UserProfile = Depends(get_current_user),
    supabase: Client = Depends(get_supabase_admin),
):
    """Upload and import a LinkedIn connections CSV."""
    if not file.filename or not file.filename.lower().endswith(".csv"):
        raise HTTPException(status_code=400, detail="File must be a CSV")

    content = await file.read()
    if len(content) > 10 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="File too large (max 10MB)")

    stats = await import_connections_csv(supabase, str(user.id), content)
    return ImportStats(**stats)


@router.post(
    "/referrals/connections/import/extension",
    response_model=ExtensionImportResult,
)
async def import_extension(
    body: ExtensionConnectionBatch,
    user: UserProfile = Depends(get_current_user),
    supabase: Client = Depends(get_supabase_admin),
):
    """Import connections from the RoleForge Chrome extension.

    The extension reads the LinkedIn connections page DOM and sends
    batches of connections here. Each connection is upserted on
    (user_id, linkedin_profile_url).
    """
    user_id = str(user.id)
    new_count = 0
    updated_count = 0

    for conn in body.connections:
        if not conn.linkedin_profile_url:
            continue

        # Parse headline into company + title (e.g. "Senior Engineer at Google")
        current_company = None
        current_title = None
        company_normalized = None
        if conn.headline:
            parts = conn.headline.split(" at ", 1)
            if len(parts) == 2:
                current_title = parts[0].strip()
                current_company = parts[1].strip()
                company_normalized = normalize_company(current_company)
            else:
                current_title = conn.headline.strip()

        record = {
            "user_id": user_id,
            "first_name": conn.first_name,
            "last_name": conn.last_name,
            "linkedin_profile_url": conn.linkedin_profile_url,
            "current_company": current_company,
            "company_normalized": company_normalized,
            "current_title": current_title,
            "import_source": "extension",
        }

        if conn.connected_on:
            record["connected_on"] = conn.connected_on

        try:
            # Check if connection exists
            existing = (
                supabase.table("referral_connections")
                .select("id")
                .eq("user_id", user_id)
                .eq("linkedin_profile_url", conn.linkedin_profile_url)
                .maybe_single()
                .execute()
            )

            if existing and existing.data:
                # Update existing
                supabase.table("referral_connections").update(
                    {k: v for k, v in record.items() if k != "user_id" and v is not None}
                ).eq("id", existing.data["id"]).execute()
                updated_count += 1
            else:
                # Insert new
                supabase.table("referral_connections").insert(record).execute()
                new_count += 1
        except Exception:
            continue

    # On final batch, compute companies matched and update profile
    companies_matched = 0
    total = 0

    if body.is_final:
        try:
            count_result = (
                supabase.table("referral_connections")
                .select("id", count="exact")
                .eq("user_id", user_id)
                .execute()
            )
            total = count_result.count or 0

            supabase.table("profiles").update(
                {"connections_count": total, "linkedin_connected": True}
            ).eq("id", user_id).execute()
        except Exception:
            pass

        # Count companies with active jobs
        try:
            conn_companies = (
                supabase.table("referral_connections")
                .select("company_normalized")
                .eq("user_id", user_id)
                .not_.is_("company_normalized", "null")
                .execute()
            )
            if conn_companies and conn_companies.data:
                unique_companies = {r["company_normalized"] for r in conn_companies.data}
                for company in unique_companies:
                    job_check = (
                        supabase.table("jobs")
                        .select("id", count="exact")
                        .eq("company_normalized", company)
                        .eq("is_active", True)
                        .limit(1)
                        .execute()
                    )
                    if job_check.count and job_check.count > 0:
                        companies_matched += 1
        except Exception:
            pass
    else:
        total = new_count + updated_count  # batch total for non-final

    return ExtensionImportResult(
        new=new_count,
        updated=updated_count,
        total=total,
        companies_matched=companies_matched,
    )


@router.get("/referrals/connections", response_model=PaginatedConnections)
async def list_connections(
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    search: str | None = None,
    company: str | None = None,
    user: UserProfile = Depends(get_current_user),
    supabase: Client = Depends(get_supabase_admin),
):
    """List user's imported connections."""
    query = (
        supabase.table("referral_connections")
        .select("*", count="exact")
        .eq("user_id", str(user.id))
    )

    if company:
        normalized = normalize_company(company)
        query = query.eq("company_normalized", normalized)

    if search:
        query = query.or_(
            f"first_name.ilike.%{search}%,"
            f"last_name.ilike.%{search}%,"
            f"current_company.ilike.%{search}%,"
            f"current_title.ilike.%{search}%"
        )

    query = query.order("current_company").range(skip, skip + limit - 1)
    result = query.execute()

    return PaginatedConnections(
        items=[ConnectionResponse(**row) for row in (result.data or [])],
        total=result.count or 0,
        skip=skip,
        limit=limit,
    )


@router.get("/referrals/connections/stats", response_model=ImportStats)
async def connection_stats(
    user: UserProfile = Depends(get_current_user),
    supabase: Client = Depends(get_supabase_admin),
):
    """Get import summary stats."""
    total = (
        supabase.table("referral_connections")
        .select("id", count="exact")
        .eq("user_id", str(user.id))
        .execute()
    )

    # Count companies with active job listings
    conn_companies = (
        supabase.table("referral_connections")
        .select("company_normalized")
        .eq("user_id", str(user.id))
        .not_.is_("company_normalized", "null")
        .execute()
    )
    unique_companies = {r["company_normalized"] for r in (conn_companies.data or [])}
    matched = 0
    for comp in unique_companies:
        check = (
            supabase.table("jobs")
            .select("id", count="exact")
            .eq("company_normalized", comp)
            .eq("is_active", True)
            .limit(1)
            .execute()
        )
        if check.count and check.count > 0:
            matched += 1

    return ImportStats(
        total_parsed=total.count or 0,
        imported=total.count or 0,
        skipped_duplicates=0,
        companies_matched=matched,
    )


@router.delete("/referrals/connections")
async def delete_all_connections(
    user: UserProfile = Depends(get_current_user),
    supabase: Client = Depends(get_supabase_admin),
):
    """Delete all user's imported connections."""
    supabase.table("referral_connections").delete().eq(
        "user_id", str(user.id)
    ).execute()
    supabase.table("profiles").update({"connections_count": 0}).eq(
        "id", str(user.id)
    ).execute()
    return {"detail": "All connections deleted"}


# ── Discovery ───────────────────────────────────────────────


@router.get(
    "/referrals/discover/{company_slug}",
    response_model=DiscoveryResponse,
)
async def discover_by_company(
    company_slug: str,
    user: UserProfile = Depends(get_current_user),
    supabase: Client = Depends(get_supabase_admin),
):
    """Find referral paths to a company."""
    company_normalized = normalize_company(company_slug)
    user_profile = user.model_dump(mode="json")
    paths = await _discover_paths(supabase, str(user.id), user_profile, company_normalized)

    return DiscoveryResponse(
        company=company_slug,
        company_normalized=company_normalized,
        total_paths=len(paths),
        paths=paths,
    )


@router.get(
    "/referrals/discover/job/{job_id}",
    response_model=DiscoveryResponse,
)
async def discover_by_job(
    job_id: str,
    user: UserProfile = Depends(get_current_user),
    supabase: Client = Depends(get_supabase_admin),
):
    """Find referral paths for a specific job."""
    job = (
        supabase.table("jobs")
        .select("company_name, company_normalized")
        .eq("id", job_id)
        .maybe_single()
        .execute()
    )
    if not job.data:
        raise HTTPException(status_code=404, detail="Job not found")

    company_normalized = job.data["company_normalized"]
    user_profile = user.model_dump(mode="json")
    paths = await _discover_paths(supabase, str(user.id), user_profile, company_normalized)

    return DiscoveryResponse(
        company=job.data["company_name"],
        company_normalized=company_normalized,
        total_paths=len(paths),
        paths=paths,
    )


async def _discover_paths(
    supabase: Client,
    user_id: str,
    user_profile: dict,
    company_normalized: str,
) -> list[ReferralPath]:
    """Find all referral paths to a company (1st-degree, 2nd-degree, and community)."""
    paths: list[ReferralPath] = []

    # ── 1st-degree: direct LinkedIn connections at the company ──
    connections = (
        supabase.table("referral_connections")
        .select("*")
        .eq("user_id", user_id)
        .eq("company_normalized", company_normalized)
        .execute()
    )

    for conn in connections.data or []:
        warmth = compute_warmth(
            channel="linkedin_1st",
            user_profile=user_profile,
            connection=conn,
        )
        signals = [f["label"] for f in warmth["factors"] if f["key"] not in ("linkedin_1st_degree",)]
        paths.append(
            ReferralPath(
                channel="linkedin_1st",
                contact_name=f"{conn['first_name']} {conn['last_name']}",
                contact_title=conn.get("current_title"),
                contact_company=conn.get("current_company"),
                connection_id=conn["id"],
                warmth=WarmthResult(**warmth),
                shared_signals=signals,
            )
        )

    # ── 2nd-degree: user's connections who know someone at the target ──
    # Strategy: find other RoleForge users who have connections at the target
    # company, then check if the current user has a connection to those users
    # (matched by linkedin_profile_url or email).
    await _discover_2nd_degree_paths(
        supabase, user_id, user_profile, company_normalized, paths
    )

    # ── Community referrers at the company (exclude self) ──
    referrers = (
        supabase.table("referrer_profiles")
        .select("*")
        .eq("company_normalized", company_normalized)
        .eq("is_active", True)
        .neq("user_id", user_id)
        .execute()
    )

    for ref in referrers.data or []:
        # Skip referrers at monthly cap
        if ref.get("referrals_this_month", 0) >= ref.get("max_referrals_per_month", 5):
            continue

        warmth = compute_warmth(
            channel="community",
            user_profile=user_profile,
            referrer_profile=ref,
        )
        signals = [f["label"] for f in warmth["factors"] if f["key"] not in ("community_referrer",)]
        paths.append(
            ReferralPath(
                channel="community",
                contact_name=ref["display_name"],
                contact_title=ref.get("job_title"),
                contact_company=ref.get("company_name"),
                referrer_profile_id=ref["id"],
                warmth=WarmthResult(**warmth),
                shared_signals=signals,
            )
        )

    # Sort by warmth score descending
    paths.sort(key=lambda p: p.warmth.score, reverse=True)
    return paths


async def _discover_2nd_degree_paths(
    supabase: Client,
    user_id: str,
    user_profile: dict,
    company_normalized: str,
    paths: list[ReferralPath],
) -> None:
    """Find 2nd-degree referral paths via mutual connections.

    Logic:
    1. Get the current user's connections (with LinkedIn URLs and emails)
    2. Find other users who have connections at the target company
    3. Check if any of the current user's connections match those other users
       (by linkedin_profile_url on their profile)
    4. If match found: user → their connection (intermediary) → other user's
       connection at target company
    """
    # Get the current user's connections' linkedin URLs and emails for matching
    user_connections = (
        supabase.table("referral_connections")
        .select("id, first_name, last_name, linkedin_profile_url, email, current_company")
        .eq("user_id", user_id)
        .execute()
    )
    if not user_connections.data:
        return

    # Build lookup sets for matching intermediaries
    conn_linkedin_urls = {}
    conn_emails = {}
    for conn in user_connections.data:
        url = conn.get("linkedin_profile_url")
        if url:
            conn_linkedin_urls[url.rstrip("/")] = conn
        email = conn.get("email")
        if email:
            conn_emails[email.lower()] = conn

    if not conn_linkedin_urls and not conn_emails:
        return

    # Find other users who have connections at the target company
    # (these are potential 2nd-degree targets)
    target_connections = (
        supabase.table("referral_connections")
        .select("user_id, first_name, last_name, current_title, current_company, id")
        .eq("company_normalized", company_normalized)
        .neq("user_id", user_id)
        .limit(50)
        .execute()
    )
    if not target_connections.data:
        return

    # For each user who has connections at the target, check if they appear
    # in the current user's connections (i.e., user knows them personally)
    other_user_ids = list({tc["user_id"] for tc in target_connections.data})

    # Fetch profiles of these other users to match against current user's connections
    other_profiles = (
        supabase.table("profiles")
        .select("id, linkedin_profile_url, email")
        .in_("id", other_user_ids)
        .execute()
    )

    # Map other user → intermediary connection (the current user's connection that IS this other user)
    user_to_intermediary: dict[str, dict] = {}
    for profile in other_profiles.data or []:
        profile_url = (profile.get("linkedin_profile_url") or "").rstrip("/")
        profile_email = (profile.get("email") or "").lower()

        intermediary = None
        if profile_url and profile_url in conn_linkedin_urls:
            intermediary = conn_linkedin_urls[profile_url]
        elif profile_email and profile_email in conn_emails:
            intermediary = conn_emails[profile_email]

        if intermediary:
            user_to_intermediary[profile["id"]] = intermediary

    if not user_to_intermediary:
        return

    # Build 2nd-degree paths: for each target connection owned by a matched user
    seen_contacts = set()
    for tc in target_connections.data:
        intermediary = user_to_intermediary.get(tc["user_id"])
        if not intermediary:
            continue

        # Avoid duplicate paths to the same person
        contact_key = f"{tc['first_name']}_{tc['last_name']}_{tc.get('current_company', '')}"
        if contact_key in seen_contacts:
            continue
        seen_contacts.add(contact_key)

        intermediary_name = f"{intermediary['first_name']} {intermediary['last_name']}"
        contact_name = f"{tc['first_name']} {tc['last_name']}"

        warmth = compute_warmth(
            channel="linkedin_2nd",
            user_profile=user_profile,
            connection=tc,
        )
        signals = [f["label"] for f in warmth["factors"] if f["key"] not in ("linkedin_2nd_degree",)]
        signals.insert(0, f"Via {intermediary_name}")

        paths.append(
            ReferralPath(
                channel="linkedin_2nd",
                contact_name=contact_name,
                contact_title=tc.get("current_title"),
                contact_company=tc.get("current_company"),
                intermediary_name=intermediary_name,
                warmth=WarmthResult(**warmth),
                shared_signals=signals,
            )
        )

    # Cap 2nd-degree paths at 10 to avoid overwhelming results
    second_degree_paths = [p for p in paths if p.channel == "linkedin_2nd"]
    if len(second_degree_paths) > 10:
        second_degree_paths.sort(key=lambda p: p.warmth.score, reverse=True)
        to_remove = set(id(p) for p in second_degree_paths[10:])
        paths[:] = [p for p in paths if id(p) not in to_remove]


# ── Referral Requests ───────────────────────────────────────


@router.post("/referrals/requests", response_model=ReferralRequestResponse)
async def create_request(
    body: ReferralRequestCreate,
    user: UserProfile = Depends(get_current_user),
    supabase: Client = Depends(get_supabase_admin),
):
    """Create a new referral request."""
    now = datetime.now(timezone.utc).isoformat()
    company_normalized = body.target_company_normalized or normalize_company(body.target_company)

    # Deduplication: prevent duplicate requests for the same contact/company pair
    dedup_query = (
        supabase.table("referral_requests")
        .select("id", count="exact")
        .eq("user_id", str(user.id))
        .eq("target_company_normalized", company_normalized)
        .not_.in_("status", ["expired", "declined", "rejected"])
    )
    if body.connection_id:
        dedup_query = dedup_query.eq("connection_id", str(body.connection_id))
    elif body.referrer_profile_id:
        dedup_query = dedup_query.eq("referrer_profile_id", str(body.referrer_profile_id))

    existing = dedup_query.limit(1).execute()
    if existing.count and existing.count > 0:
        raise HTTPException(
            status_code=409,
            detail="An active referral request already exists for this contact and company",
        )

    data = {
        "user_id": str(user.id),
        "target_company": body.target_company,
        "target_company_normalized": company_normalized,
        "target_job_id": str(body.target_job_id) if body.target_job_id else None,
        "target_role_title": body.target_role_title,
        "connection_id": str(body.connection_id) if body.connection_id else None,
        "referrer_profile_id": str(body.referrer_profile_id) if body.referrer_profile_id else None,
        "referral_channel": body.referral_channel,
        "warmth_score": float(body.warmth_score) if body.warmth_score else None,
        "warmth_factors": [f.model_dump() for f in body.warmth_factors],
        "intermediary_name": body.intermediary_name,
        "status": "identified",
        "status_history": [{"status": "identified", "changed_at": now, "note": None}],
        "created_at": now,
        "updated_at": now,
    }

    result = supabase.table("referral_requests").insert(data).execute()
    if not result.data:
        raise HTTPException(status_code=500, detail="Failed to create referral request")

    return ReferralRequestResponse(**result.data[0])


@router.get("/referrals/requests", response_model=PaginatedReferralRequests)
async def list_requests(
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    status: str | None = None,
    company: str | None = None,
    user: UserProfile = Depends(get_current_user),
    supabase: Client = Depends(get_supabase_admin),
):
    """List user's referral requests."""
    query = (
        supabase.table("referral_requests")
        .select("*", count="exact")
        .eq("user_id", str(user.id))
    )

    if status:
        query = query.eq("status", status)
    if company:
        query = query.eq("target_company_normalized", normalize_company(company))

    query = query.order("created_at", desc=True).range(skip, skip + limit - 1)
    result = query.execute()

    items = []
    for row in result.data or []:
        resp = ReferralRequestResponse(**row)
        # Enrich with contact name if connection_id is set
        resp = await _enrich_request(supabase, resp, row)
        items.append(resp)

    return PaginatedReferralRequests(
        items=items,
        total=result.count or 0,
        skip=skip,
        limit=limit,
    )


@router.get("/referrals/requests/{request_id}", response_model=ReferralRequestResponse)
async def get_request(
    request_id: str,
    user: UserProfile = Depends(get_current_user),
    supabase: Client = Depends(get_supabase_admin),
):
    """Get a single referral request."""
    result = (
        supabase.table("referral_requests")
        .select("*")
        .eq("id", request_id)
        .eq("user_id", str(user.id))
        .maybe_single()
        .execute()
    )
    if not result.data:
        raise HTTPException(status_code=404, detail="Referral request not found")

    resp = ReferralRequestResponse(**result.data)
    resp = await _enrich_request(supabase, resp, result.data)
    return resp


@router.put("/referrals/requests/{request_id}/status", response_model=ReferralRequestResponse)
async def update_status(
    request_id: str,
    body: ReferralRequestUpdate,
    user: UserProfile = Depends(get_current_user),
    supabase: Client = Depends(get_supabase_admin),
):
    """Update a referral request's status."""
    try:
        updated = await update_request_status(
            supabase, request_id, str(user.id), body.status, body.note
        )
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

    if not updated:
        raise HTTPException(status_code=404, detail="Referral request not found")

    return ReferralRequestResponse(**updated)


# ── Bulk Operations ────────────────────────────────────────


@router.put("/referrals/requests/bulk/status", response_model=BulkStatusResult)
async def bulk_update_status(
    body: BulkStatusUpdate,
    user: UserProfile = Depends(get_current_user),
    supabase: Client = Depends(get_supabase_admin),
):
    """Bulk update the status of multiple referral requests."""
    if len(body.request_ids) > 50:
        raise HTTPException(status_code=400, detail="Maximum 50 requests per bulk operation")

    result = BulkStatusResult()

    for req_id in body.request_ids:
        try:
            updated = await update_request_status(
                supabase, str(req_id), str(user.id), body.status, body.note
            )
            if updated:
                result.updated += 1
            else:
                result.failed += 1
                result.errors.append(f"{req_id}: not found")
        except ValueError as e:
            result.failed += 1
            result.errors.append(f"{req_id}: {e}")

    return result


# ── Dashboard & Follow-ups ──────────────────────────────────


@router.get("/referrals/dashboard", response_model=ReferralDashboardStats)
async def dashboard_stats(
    user: UserProfile = Depends(get_current_user),
    supabase: Client = Depends(get_supabase_admin),
):
    """Aggregated referral stats for the dashboard."""
    user_id = str(user.id)

    # All requests
    requests = (
        supabase.table("referral_requests")
        .select("status, warmth_score")
        .eq("user_id", user_id)
        .execute()
    )

    by_status: dict[str, int] = {}
    warmth_scores: list[float] = []
    for req in requests.data or []:
        s = req["status"]
        by_status[s] = by_status.get(s, 0) + 1
        if req.get("warmth_score"):
            warmth_scores.append(float(req["warmth_score"]))

    # Connections count
    conns = (
        supabase.table("referral_connections")
        .select("company_normalized", count="exact")
        .eq("user_id", user_id)
        .execute()
    )
    unique_companies = len({
        r["company_normalized"]
        for r in (conns.data or [])
        if r.get("company_normalized")
    })

    # Follow-ups due
    now = datetime.now(timezone.utc).isoformat()
    follow_ups = (
        supabase.table("referral_requests")
        .select("id", count="exact")
        .eq("user_id", user_id)
        .lte("next_follow_up_at", now)
        .in_("status", ["message_sent", "response_received"])
        .execute()
    )

    from decimal import Decimal

    avg_warmth = None
    if warmth_scores:
        avg_warmth = Decimal(str(round(sum(warmth_scores) / len(warmth_scores), 2)))

    return ReferralDashboardStats(
        total_requests=len(requests.data or []),
        by_status=by_status,
        total_connections=conns.count or 0,
        companies_with_connections=unique_companies,
        avg_warmth_score=avg_warmth,
        follow_ups_due=follow_ups.count or 0,
    )


@router.get("/referrals/follow-ups", response_model=list[FollowUpItem])
async def pending_follow_ups(
    user: UserProfile = Depends(get_current_user),
    supabase: Client = Depends(get_supabase_admin),
):
    """Get pending follow-up reminders."""
    now = datetime.now(timezone.utc)
    result = (
        supabase.table("referral_requests")
        .select("*")
        .eq("user_id", str(user.id))
        .lte("next_follow_up_at", now.isoformat())
        .in_("status", ["message_sent", "response_received"])
        .order("next_follow_up_at")
        .execute()
    )

    items: list[FollowUpItem] = []
    for row in result.data or []:
        follow_up_at = datetime.fromisoformat(row["next_follow_up_at"])
        days_overdue = max(0, (now - follow_up_at).days)

        # Get contact name
        contact_name = None
        if row.get("connection_id"):
            conn = (
                supabase.table("referral_connections")
                .select("first_name, last_name")
                .eq("id", row["connection_id"])
                .maybe_single()
                .execute()
            )
            if conn.data:
                contact_name = f"{conn.data['first_name']} {conn.data['last_name']}"

        items.append(
            FollowUpItem(
                request_id=row["id"],
                target_company=row["target_company"],
                target_role_title=row.get("target_role_title"),
                contact_name=contact_name,
                status=row["status"],
                next_follow_up_at=follow_up_at,
                follow_up_count=row.get("follow_up_count", 0),
                days_overdue=days_overdue,
            )
        )

    return items


# ── Referrer Community ──────────────────────────────────────


@router.post("/referrals/referrer-profile", response_model=ReferrerProfileResponse)
async def create_referrer_profile(
    body: ReferrerProfileCreate,
    user: UserProfile = Depends(get_current_user),
    supabase: Client = Depends(get_supabase_admin),
):
    """Opt-in as a referrer at your company."""
    company_normalized = body.company_normalized or normalize_company(body.company_name)

    data = {
        "user_id": str(user.id),
        "company_name": body.company_name,
        "company_normalized": company_normalized,
        "job_title": body.job_title,
        "department": body.department,
        "display_name": body.display_name,
        "bio": body.bio,
        "alma_mater": body.alma_mater,
        "max_referrals_per_month": body.max_referrals_per_month,
        "preferred_roles": body.preferred_roles,
        "preferred_experience_min": body.preferred_experience_min,
        "preferred_experience_max": body.preferred_experience_max,
    }

    result = supabase.table("referrer_profiles").insert(data).execute()
    if not result.data:
        raise HTTPException(status_code=500, detail="Failed to create referrer profile")

    # Update is_referrer flag on profile
    supabase.table("profiles").update({"is_referrer": True}).eq(
        "id", str(user.id)
    ).execute()

    return ReferrerProfileResponse(**result.data[0])


@router.get("/referrals/referrer-profile", response_model=list[ReferrerProfileResponse])
async def get_own_referrer_profiles(
    user: UserProfile = Depends(get_current_user),
    supabase: Client = Depends(get_supabase_admin),
):
    """Get user's own referrer profiles."""
    result = (
        supabase.table("referrer_profiles")
        .select("*")
        .eq("user_id", str(user.id))
        .order("created_at", desc=True)
        .execute()
    )
    return [ReferrerProfileResponse(**row) for row in (result.data or [])]


@router.put(
    "/referrals/referrer-profile/{profile_id}",
    response_model=ReferrerProfileResponse,
)
async def update_referrer_profile(
    profile_id: str,
    body: ReferrerProfileUpdate,
    user: UserProfile = Depends(get_current_user),
    supabase: Client = Depends(get_supabase_admin),
):
    """Update a referrer profile."""
    update_data = body.model_dump(exclude_none=True)
    if not update_data:
        raise HTTPException(status_code=400, detail="No fields to update")

    update_data["updated_at"] = datetime.now(timezone.utc).isoformat()

    result = (
        supabase.table("referrer_profiles")
        .update(update_data)
        .eq("id", profile_id)
        .eq("user_id", str(user.id))
        .execute()
    )
    if not result.data:
        raise HTTPException(status_code=404, detail="Referrer profile not found")

    return ReferrerProfileResponse(**result.data[0])


# ── Helpers ─────────────────────────────────────────────────


async def _enrich_request(
    supabase: Client,
    resp: ReferralRequestResponse,
    row: dict,
) -> ReferralRequestResponse:
    """Enrich a referral request with contact name from connection or referrer."""
    if row.get("connection_id"):
        conn = (
            supabase.table("referral_connections")
            .select("first_name, last_name, current_title")
            .eq("id", row["connection_id"])
            .maybe_single()
            .execute()
        )
        if conn.data:
            resp.contact_name = f"{conn.data['first_name']} {conn.data['last_name']}"
            resp.contact_title = conn.data.get("current_title")
    elif row.get("referrer_profile_id"):
        ref = (
            supabase.table("referrer_profiles")
            .select("display_name, job_title")
            .eq("id", row["referrer_profile_id"])
            .maybe_single()
            .execute()
        )
        if ref.data:
            resp.contact_name = ref.data["display_name"]
            resp.contact_title = ref.data.get("job_title")

    return resp
