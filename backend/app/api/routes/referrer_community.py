"""Referrer community API routes.

Handles referrer profile management, incoming request viewing,
and accept/decline actions for community referrers.
"""

from __future__ import annotations

import secrets
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel
from supabase import Client

from app.api.deps import get_current_user, get_supabase_admin
from app.models.referral import (
    ReferrerProfileCreate,
    ReferrerProfileUpdate,
    ReferrerProfileResponse,
    IncomingReferralRequest,
    ReferrerRequestAction,
)
from app.models.user import UserProfile
from app.services.company_normalizer import normalize as normalize_company

# Common free email domains — work emails should NOT use these
_FREE_EMAIL_DOMAINS = {
    "gmail.com", "yahoo.com", "hotmail.com", "outlook.com", "live.com",
    "rediffmail.com", "aol.com", "icloud.com", "protonmail.com",
    "zoho.com", "mail.com", "yandex.com", "gmx.com",
}


class EmailVerifyRequest(BaseModel):
    work_email: str


class EmailVerifyConfirm(BaseModel):
    token: str

router = APIRouter(prefix="/referrals/community", tags=["referrer-community"])


@router.post("/referrer-profile", response_model=ReferrerProfileResponse)
async def create_referrer_profile(
    body: ReferrerProfileCreate,
    user: UserProfile = Depends(get_current_user),
    supabase: Client = Depends(get_supabase_admin),
):
    """Opt in as a community referrer for a company."""
    company_normalized = body.company_normalized or normalize_company(body.company_name)

    insert_data = {
        "user_id": str(user.id),
        "company_name": body.company_name,
        "company_normalized": company_normalized,
        "job_title": body.job_title,
        "department": body.department,
        "display_name": body.display_name,
        "bio": body.bio,
        "alma_mater": body.alma_mater,
        "work_email": body.work_email,
        "max_referrals_per_month": body.max_referrals_per_month,
        "preferred_roles": body.preferred_roles,
        "preferred_experience_min": body.preferred_experience_min,
        "preferred_experience_max": body.preferred_experience_max,
    }

    result = supabase.table("referrer_profiles").insert(insert_data).execute()

    if not result.data:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Failed to create referrer profile. You may already have a profile for this company.",
        )

    # Update user's is_referrer flag
    supabase.table("profiles").update({"is_referrer": True}).eq("id", str(user.id)).execute()

    return ReferrerProfileResponse(**result.data[0])


@router.get("/referrer-profile", response_model=list[ReferrerProfileResponse])
async def get_own_referrer_profiles(
    user: UserProfile = Depends(get_current_user),
    supabase: Client = Depends(get_supabase_admin),
):
    """Get the current user's referrer profiles."""
    result = (
        supabase.table("referrer_profiles")
        .select("*")
        .eq("user_id", str(user.id))
        .order("created_at", desc=True)
        .execute()
    )
    return [ReferrerProfileResponse(**row) for row in (result.data or [])]


@router.put("/referrer-profile/{profile_id}", response_model=ReferrerProfileResponse)
async def update_referrer_profile(
    profile_id: str,
    body: ReferrerProfileUpdate,
    user: UserProfile = Depends(get_current_user),
    supabase: Client = Depends(get_supabase_admin),
):
    """Update a referrer profile."""
    update_data = body.model_dump(exclude_none=True)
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


@router.get(
    "/referrer-profile/{profile_id}/requests",
    response_model=list[IncomingReferralRequest],
)
async def get_incoming_requests(
    profile_id: str,
    status_filter: str | None = None,
    user: UserProfile = Depends(get_current_user),
    supabase: Client = Depends(get_supabase_admin),
):
    """View incoming referral requests for a referrer profile.

    Only the profile owner can view these.
    """
    # Verify ownership
    profile_result = (
        supabase.table("referrer_profiles")
        .select("id")
        .eq("id", profile_id)
        .eq("user_id", str(user.id))
        .maybe_single()
        .execute()
    )
    if not profile_result.data:
        raise HTTPException(status_code=404, detail="Referrer profile not found")

    # Fetch incoming requests
    query = (
        supabase.table("referral_requests")
        .select("*")
        .eq("referrer_profile_id", profile_id)
    )

    if status_filter:
        query = query.eq("status", status_filter)

    result = query.order("created_at", desc=True).execute()

    # Enrich with requester profile info
    requests = []
    for row in result.data or []:
        # Fetch requester profile
        requester = (
            supabase.table("profiles")
            .select("full_name, skills, years_experience, is_fresher, preferences")
            .eq("id", row["user_id"])
            .maybe_single()
            .execute()
        )

        requester_data = requester.data or {}
        prefs = requester_data.get("preferences") or {}

        headline_parts = []
        if requester_data.get("years_experience"):
            headline_parts.append(f"{requester_data['years_experience']} yrs exp")
        elif requester_data.get("is_fresher"):
            headline_parts.append("Fresher")
        if prefs.get("desired_role"):
            headline_parts.append(prefs["desired_role"])

        requests.append(IncomingReferralRequest(
            id=row["id"],
            user_id=row["user_id"],
            target_company=row["target_company"],
            target_role_title=row.get("target_role_title"),
            referral_channel=row["referral_channel"],
            warmth_score=row.get("warmth_score"),
            status=row["status"],
            decline_reason=row.get("decline_reason"),
            created_at=row.get("created_at"),
            requester_name=requester_data.get("full_name"),
            requester_headline=" | ".join(headline_parts) if headline_parts else None,
            requester_skills=(requester_data.get("skills") or [])[:6],
            requester_experience=requester_data.get("years_experience"),
            requester_is_fresher=requester_data.get("is_fresher", False),
        ))

    return requests


@router.put("/referrer-profile/{profile_id}/requests/{request_id}")
async def handle_incoming_request(
    profile_id: str,
    request_id: str,
    body: ReferrerRequestAction,
    user: UserProfile = Depends(get_current_user),
    supabase: Client = Depends(get_supabase_admin),
):
    """Accept or decline an incoming referral request."""
    # Verify ownership of referrer profile
    profile_result = (
        supabase.table("referrer_profiles")
        .select("id, referrals_this_month, max_referrals_per_month, total_referrals_given")
        .eq("id", profile_id)
        .eq("user_id", str(user.id))
        .maybe_single()
        .execute()
    )
    if not profile_result.data:
        raise HTTPException(status_code=404, detail="Referrer profile not found")

    profile = profile_result.data

    # Verify the request targets this referrer profile
    req_result = (
        supabase.table("referral_requests")
        .select("*")
        .eq("id", request_id)
        .eq("referrer_profile_id", profile_id)
        .maybe_single()
        .execute()
    )
    if not req_result.data:
        raise HTTPException(status_code=404, detail="Referral request not found for this profile")

    now = datetime.now(timezone.utc)
    request_data = req_result.data

    if body.action == "accept":
        # Check monthly quota
        if profile["referrals_this_month"] >= profile["max_referrals_per_month"]:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Monthly referral limit reached ({profile['max_referrals_per_month']})",
            )

        # Update request status to referral_submitted
        history = request_data.get("status_history") or []
        history.append({
            "status": "referral_submitted",
            "changed_at": now.isoformat(),
            "note": body.note or "Accepted by community referrer",
        })

        supabase.table("referral_requests").update({
            "status": "referral_submitted",
            "status_history": history,
            "referral_submitted_at": now.isoformat(),
            "response_type": "accepted",
            "response_received_at": now.isoformat(),
            "next_follow_up_at": None,
            "updated_at": now.isoformat(),
        }).eq("id", request_id).execute()

        # Increment referrer counters
        supabase.table("referrer_profiles").update({
            "referrals_this_month": profile["referrals_this_month"] + 1,
            "total_referrals_given": profile["total_referrals_given"] + 1,
            "updated_at": now.isoformat(),
        }).eq("id", profile_id).execute()

        return {"status": "accepted", "message": "Referral request accepted"}

    elif body.action == "decline":
        history = request_data.get("status_history") or []
        decline_note = body.note or "Declined by community referrer"
        if body.decline_reason:
            decline_note = f"[{body.decline_reason}] {decline_note}"

        history.append({
            "status": "declined",
            "changed_at": now.isoformat(),
            "note": decline_note,
        })

        supabase.table("referral_requests").update({
            "status": "declined",
            "status_history": history,
            "response_type": "declined",
            "response_received_at": now.isoformat(),
            "decline_reason": body.decline_reason,
            "outcome_notes": body.note,
            "next_follow_up_at": None,
            "updated_at": now.isoformat(),
        }).eq("id", request_id).execute()

        return {
            "status": "declined",
            "message": "Referral request declined",
            "decline_reason": body.decline_reason,
        }

    else:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Action must be 'accept' or 'decline'",
        )


@router.post("/referrer-profile/{profile_id}/verify-email")
async def send_verification_email(
    profile_id: str,
    body: EmailVerifyRequest,
    user: UserProfile = Depends(get_current_user),
    supabase: Client = Depends(get_supabase_admin),
):
    """Send a work email verification token for a referrer profile.

    Validates that the email is a work email (not a free provider like Gmail)
    and generates a verification token.
    """
    # Verify ownership
    profile_result = (
        supabase.table("referrer_profiles")
        .select("id")
        .eq("id", profile_id)
        .eq("user_id", str(user.id))
        .maybe_single()
        .execute()
    )
    if not profile_result.data:
        raise HTTPException(status_code=404, detail="Referrer profile not found")

    # Validate work email domain
    email = body.work_email.strip().lower()
    if "@" not in email:
        raise HTTPException(status_code=400, detail="Invalid email address")

    domain = email.split("@")[1]
    if domain in _FREE_EMAIL_DOMAINS:
        raise HTTPException(
            status_code=400,
            detail="Please use your work email, not a personal email (e.g., Gmail, Yahoo). "
                   "Work email verification confirms your company affiliation.",
        )

    # Generate token
    token = secrets.token_urlsafe(32)
    expires_at = (datetime.now(timezone.utc) + timedelta(hours=24)).isoformat()

    supabase.table("referrer_profiles").update({
        "work_email": email,
        "verification_token": token,
        "verification_token_expires_at": expires_at,
        "work_email_verified": False,
        "updated_at": datetime.now(timezone.utc).isoformat(),
    }).eq("id", profile_id).execute()

    # In production: send actual email with the token via Supabase Edge Function or SMTP.
    # For now, return the token in the response for testing.
    return {
        "message": f"Verification email sent to {email}. Please check your inbox.",
        "email": email,
        "expires_in_hours": 24,
        # Remove in production — only for development/testing:
        "_dev_token": token,
    }


@router.post("/referrer-profile/{profile_id}/verify-email/confirm")
async def confirm_verification_email(
    profile_id: str,
    body: EmailVerifyConfirm,
    user: UserProfile = Depends(get_current_user),
    supabase: Client = Depends(get_supabase_admin),
):
    """Confirm a work email verification token."""
    result = (
        supabase.table("referrer_profiles")
        .select("id, verification_token, verification_token_expires_at")
        .eq("id", profile_id)
        .eq("user_id", str(user.id))
        .maybe_single()
        .execute()
    )
    if not result.data:
        raise HTTPException(status_code=404, detail="Referrer profile not found")

    profile = result.data

    if not profile.get("verification_token"):
        raise HTTPException(status_code=400, detail="No pending verification")

    if profile["verification_token"] != body.token:
        raise HTTPException(status_code=400, detail="Invalid verification token")

    # Check expiry
    expires_at = profile.get("verification_token_expires_at")
    if expires_at:
        exp = datetime.fromisoformat(expires_at.replace("Z", "+00:00"))
        if datetime.now(timezone.utc) > exp:
            raise HTTPException(status_code=400, detail="Verification token has expired")

    supabase.table("referrer_profiles").update({
        "work_email_verified": True,
        "verification_token": None,
        "verification_token_expires_at": None,
        "updated_at": datetime.now(timezone.utc).isoformat(),
    }).eq("id", profile_id).execute()

    return {"message": "Work email verified successfully", "verified": True}


@router.get("/browse", response_model=list[ReferrerProfileResponse])
async def browse_referrers(
    company: str | None = None,
    skip: int = 0,
    limit: int = 20,
    user: UserProfile = Depends(get_current_user),
    supabase: Client = Depends(get_supabase_admin),
):
    """Browse active community referrers, optionally filtered by company."""
    query = (
        supabase.table("referrer_profiles")
        .select("*", count="exact")
        .eq("is_active", True)
        .neq("user_id", str(user.id))  # exclude self
    )

    if company:
        normalized = normalize_company(company)
        query = query.eq("company_normalized", normalized)

    result = query.order("total_referrals_given", desc=True).range(skip, skip + limit - 1).execute()

    return [ReferrerProfileResponse(**row) for row in (result.data or [])]
