"""Hiring probability score — composite "your chances" number.

Combines: match_score (40%) + referral_warmth (30%) +
company_responsiveness (20%) + role_competitiveness (10%).

Returns 0-100 score with breakdown per signal.
"""

from __future__ import annotations

import asyncio
import logging

from supabase import Client

from app.services.matching import _compute_rule_based_score
from app.services.warmth_scoring import compute_warmth

logger = logging.getLogger(__name__)

# Weights for composite score
WEIGHT_MATCH = 0.40
WEIGHT_REFERRAL = 0.30
WEIGHT_RESPONSIVENESS = 0.20
WEIGHT_COMPETITIVENESS = 0.10

# Status classifications for company responsiveness
_POSITIVE_STATUSES = frozenset(("referral_submitted", "interview_secured", "hired"))
_NEGATIVE_STATUSES = frozenset(("expired", "declined", "rejected"))

# Application count thresholds → competitiveness score (fewer applicants = higher score)
_COMPETITIVENESS_TIERS = ((0, 80), (5, 70), (15, 50), (30, 35))
_COMPETITIVENESS_FLOOR = 20


async def _get_best_warmth_score(
    supabase: Client,
    user_id: str,
    user_profile: dict,
    company_normalized: str,
) -> dict:
    """Find the best referral path warmth score for a user→company pair."""
    # Check 1st-degree connections at this company
    try:
        conn_result = (
            supabase.table("referral_connections")
            .select("*")
            .eq("user_id", user_id)
            .eq("company_normalized", company_normalized)
            .limit(10)
            .execute()
        )
    except Exception:
        conn_result = None

    best_score = 0
    best_tier = "none"
    best_factors: list[dict] = []

    for conn in (conn_result.data if conn_result else None) or []:
        result = compute_warmth(
            channel="linkedin_1st",
            user_profile=user_profile,
            connection=conn,
        )
        score = float(result["score"])
        if score > best_score:
            best_score = score
            best_tier = result["tier"]
            best_factors = result["factors"]

    # Check community referrers at this company
    try:
        referrer_result = (
            supabase.table("referrer_profiles")
            .select("*")
            .eq("company_normalized", company_normalized)
            .eq("is_active", True)
            .limit(10)
            .execute()
        )
    except Exception:
        referrer_result = None

    for referrer in (referrer_result.data if referrer_result else None) or []:
        # Skip the user's own referrer profiles
        if referrer.get("user_id") == user_id:
            continue
        result = compute_warmth(
            channel="community",
            user_profile=user_profile,
            referrer_profile=referrer,
        )
        score = float(result["score"])
        if score > best_score:
            best_score = score
            best_tier = result["tier"]
            best_factors = result["factors"]

    return {"score": best_score, "tier": best_tier, "factors": best_factors}


async def _compute_company_responsiveness(
    supabase: Client,
    company_normalized: str,
) -> int:
    """Derive company responsiveness from community referral outcomes + hiring activity.

    Score 0-100:
    - Referral→interview conversion at this company (from referral_requests)
    - Hiring activity signal from the companies table
    """
    score = 50  # baseline: unknown company

    # Check referral outcomes at this company
    try:
        req_result = (
            supabase.table("referral_requests")
            .select("status")
            .eq("target_company_normalized", company_normalized)
            .execute()
        )
    except Exception:
        req_result = None

    requests = (req_result.data if req_result else None) or []
    if len(requests) >= 3:
        positive = sum(1 for r in requests if r["status"] in _POSITIVE_STATUSES)
        negative = sum(1 for r in requests if r["status"] in _NEGATIVE_STATUSES)
        total_resolved = positive + negative
        if total_resolved > 0:
            score = int(40 + (positive / total_resolved) * 60)  # range 40-100

    # Boost/penalize based on hiring activity from companies table
    try:
        company_result = (
            supabase.table("companies")
            .select("hiring_activity")
            .eq("name_normalized", company_normalized)
            .maybe_single()
            .execute()
        )
    except Exception:
        company_result = None

    if company_result and company_result.data:
        activity = company_result.data.get("hiring_activity")
        if activity == "high":
            score = min(100, score + 15)
        elif activity == "low":
            score = max(0, score - 15)

    return score


async def _compute_role_competitiveness(
    supabase: Client,
    job_id: str,
) -> int:
    """Estimate role competitiveness (inverse = better for the user).

    Lower competition → higher score for the candidate.
    """
    try:
        app_result = (
            supabase.table("applications")
            .select("id", count="exact")
            .eq("job_id", job_id)
            .execute()
        )
    except Exception:
        app_result = None

    app_count = (app_result.count if app_result else None) or 0
    for threshold, tier_score in _COMPETITIVENESS_TIERS:
        if app_count <= threshold:
            return tier_score
    return _COMPETITIVENESS_FLOOR


async def compute_hiring_probability(
    supabase: Client,
    user_profile: dict,
    job: dict,
) -> dict:
    """Compute composite hiring probability for a user×job pair.

    Returns:
        {
            "probability": int (0-100),
            "signals": {
                "match_score": int,
                "referral_warmth": int,
                "company_responsiveness": int,
                "role_competitiveness": int,
            },
            "referral_tier": str ("hot"/"warm"/"cool"/"none"),
            "summary": str,
            "recommendation": str,
        }
    """
    user_id = str(user_profile.get("id", ""))
    job_id = str(job.get("id", ""))
    company_normalized = job.get("company_normalized") or ""

    # Match score is synchronous — compute inline
    match_score = _compute_rule_based_score(user_profile, job)["overall_score"]

    # Run independent DB lookups concurrently
    warmth, responsiveness, competitiveness = await asyncio.gather(
        _get_best_warmth_score(supabase, user_id, user_profile, company_normalized),
        _compute_company_responsiveness(supabase, company_normalized),
        _compute_role_competitiveness(supabase, job_id),
    )

    referral_warmth = int(warmth["score"])
    referral_tier = warmth["tier"]

    probability = max(0, min(100, int(
        match_score * WEIGHT_MATCH
        + referral_warmth * WEIGHT_REFERRAL
        + responsiveness * WEIGHT_RESPONSIVENESS
        + competitiveness * WEIGHT_COMPETITIVENESS
    )))

    summary = _build_summary(probability, match_score, referral_tier, responsiveness)
    recommendation = _build_recommendation(
        match_score, referral_warmth, referral_tier, responsiveness,
    )

    return {
        "probability": probability,
        "signals": {
            "match_score": match_score,
            "referral_warmth": referral_warmth,
            "company_responsiveness": responsiveness,
            "role_competitiveness": competitiveness,
        },
        "referral_tier": referral_tier,
        "summary": summary,
        "recommendation": recommendation,
    }


async def get_prioritized_jobs(
    supabase: Client,
    user_profile: dict,
    limit: int = 5,
) -> list[dict]:
    """Return the top N jobs ranked by hiring probability.

    Fetches recent active jobs, scores each, and returns the best opportunities.
    """
    prefs = user_profile.get("preferences") or {}

    query = supabase.table("jobs").select("*").eq("is_active", True)

    if prefs.get("locations"):
        locations = prefs["locations"]
        or_clauses = [f"location.ilike.%{loc}%" for loc in locations]
        or_clauses.append("is_remote.eq.true")
        query = query.or_(",".join(or_clauses))

    if prefs.get("min_salary_lpa"):
        query = query.gte("salary_max_lpa", float(prefs["min_salary_lpa"]) * 0.8)

    pool_size = min(limit * 10, 50)
    query = query.order("posted_at", desc=True).range(0, pool_size - 1)
    try:
        result = query.execute()
    except Exception:
        return []

    if not result or not result.data:
        return []

    # Score all jobs concurrently
    results = await asyncio.gather(
        *(compute_hiring_probability(supabase, user_profile, job) for job in result.data),
        return_exceptions=True,
    )

    scored: list[dict] = []
    for job, hp in zip(result.data, results):
        if isinstance(hp, BaseException):
            logger.warning("Failed to score job %s: %s", job.get("id"), hp)
            continue
        job.pop("embedding", None)
        scored.append({
            **job,
            "hiring_probability": hp["probability"],
            "probability_signals": hp["signals"],
            "referral_tier": hp["referral_tier"],
            "probability_summary": hp["summary"],
            "probability_recommendation": hp["recommendation"],
        })

    scored.sort(key=lambda j: j["hiring_probability"], reverse=True)
    return scored[:limit]


def _build_summary(
    probability: int,
    match_score: int,
    referral_tier: str,
    responsiveness: int,
) -> str:
    """Build a one-line human-readable summary."""
    parts = []

    if match_score >= 80:
        parts.append("Strong profile match")
    elif match_score >= 60:
        parts.append("Good profile match")
    else:
        parts.append("Moderate profile match")

    if referral_tier == "hot":
        parts.append("Hot referral path")
    elif referral_tier == "warm":
        parts.append("Warm referral path")
    elif referral_tier == "cool":
        parts.append("Cool referral path")

    if responsiveness >= 70:
        parts.append("Responsive company")
    elif responsiveness <= 35:
        parts.append("Low company responsiveness")

    tier_label = (
        "High" if probability >= 70
        else "Moderate" if probability >= 45
        else "Low"
    )
    return f"{tier_label} chance of interview — {', '.join(parts)}"


def _build_recommendation(
    match_score: int,
    referral_warmth: int,
    referral_tier: str,
    responsiveness: int,
) -> str:
    """Build the single most impactful next action."""
    # Biggest gap determines recommendation
    if referral_tier == "none" and match_score >= 60:
        return "Import LinkedIn connections to find referral paths — referrals are 15x more likely to convert"
    if referral_tier == "cool" and match_score >= 60:
        return "Look for a warmer referral path — try alumni connections or community referrers"
    if match_score < 60 and referral_warmth >= 40:
        return "Improve your resume to boost match score — check ATS suggestions for this job"
    if referral_tier in ("hot", "warm") and match_score >= 70:
        return "Strong position — send your referral request now"
    if responsiveness <= 35:
        return "This company has low responsiveness — prioritize jobs with warmer referral paths"
    return "Apply early and follow up — your profile is a reasonable match"
