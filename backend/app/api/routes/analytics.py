"""Referral analytics endpoints.

Tracks which paths convert, which companies are responsive,
and message effectiveness metrics.
"""

from __future__ import annotations

from datetime import datetime, timedelta, timezone
from decimal import Decimal

from fastapi import APIRouter, Depends
from pydantic import BaseModel
from supabase import Client

from app.api.deps import get_current_user, get_supabase_admin
from app.models.user import UserProfile

router = APIRouter()


class ChannelConversion(BaseModel):
    channel: str
    total: int = 0
    responded: int = 0
    referred: int = 0
    interviewed: int = 0
    hired: int = 0
    conversion_rate: float = 0.0  # responded / total


class CompanyResponsiveness(BaseModel):
    company: str
    company_normalized: str
    total_requests: int = 0
    responses: int = 0
    avg_response_days: float | None = None
    response_rate: float = 0.0


class WarmthTierStats(BaseModel):
    tier: str  # hot, warm, cool
    total: int = 0
    success_count: int = 0  # reached referral_submitted or beyond
    success_rate: float = 0.0


class WeeklyActivity(BaseModel):
    week: str  # ISO week label e.g. "Mar 17"
    sent: int = 0
    responses: int = 0
    referrals: int = 0


class ReferralAnalytics(BaseModel):
    # Funnel
    total_requests: int = 0
    total_sent: int = 0
    total_responses: int = 0
    total_referrals: int = 0
    total_interviews: int = 0
    total_hired: int = 0

    # Conversion rates
    send_rate: float = 0.0  # sent / requests
    response_rate: float = 0.0  # responses / sent
    referral_rate: float = 0.0  # referrals / responses
    overall_conversion: float = 0.0  # interviews / requests

    # Breakdowns
    by_channel: list[ChannelConversion] = []
    by_warmth_tier: list[WarmthTierStats] = []
    top_companies: list[CompanyResponsiveness] = []
    weekly_activity: list[WeeklyActivity] = []

    # Averages
    avg_warmth_score: float | None = None
    avg_days_to_response: float | None = None


@router.get("/referrals/analytics", response_model=ReferralAnalytics)
async def get_analytics(
    user: UserProfile = Depends(get_current_user),
    supabase: Client = Depends(get_supabase_admin),
):
    """Get referral analytics for the current user."""
    user_id = str(user.id)

    # Fetch all requests
    result = (
        supabase.table("referral_requests")
        .select("*")
        .eq("user_id", user_id)
        .execute()
    )
    requests = result.data or []

    if not requests:
        return ReferralAnalytics()

    # === Funnel counts ===
    positive_statuses = {
        "message_sent", "response_received", "referral_submitted",
        "interview_secured", "hired",
    }
    sent = [r for r in requests if r["status"] in positive_statuses or r.get("message_sent_at")]
    responded = [r for r in requests if r["status"] in {"response_received", "referral_submitted", "interview_secured", "hired"} or r.get("response_received_at")]
    referred = [r for r in requests if r["status"] in {"referral_submitted", "interview_secured", "hired"} or r.get("referral_submitted_at")]
    interviewed = [r for r in requests if r["status"] in {"interview_secured", "hired"}]
    hired = [r for r in requests if r["status"] == "hired"]

    total = len(requests)
    analytics = ReferralAnalytics(
        total_requests=total,
        total_sent=len(sent),
        total_responses=len(responded),
        total_referrals=len(referred),
        total_interviews=len(interviewed),
        total_hired=len(hired),
        send_rate=round(len(sent) / total * 100, 1) if total else 0,
        response_rate=round(len(responded) / len(sent) * 100, 1) if sent else 0,
        referral_rate=round(len(referred) / len(responded) * 100, 1) if responded else 0,
        overall_conversion=round(len(interviewed) / total * 100, 1) if total else 0,
    )

    # === By channel ===
    channel_map: dict[str, dict] = {}
    for r in requests:
        ch = r.get("referral_channel", "unknown")
        if ch not in channel_map:
            channel_map[ch] = {"total": 0, "responded": 0, "referred": 0, "interviewed": 0, "hired": 0}
        channel_map[ch]["total"] += 1
        if r.get("response_received_at") or r["status"] in {"response_received", "referral_submitted", "interview_secured", "hired"}:
            channel_map[ch]["responded"] += 1
        if r.get("referral_submitted_at") or r["status"] in {"referral_submitted", "interview_secured", "hired"}:
            channel_map[ch]["referred"] += 1
        if r["status"] in {"interview_secured", "hired"}:
            channel_map[ch]["interviewed"] += 1
        if r["status"] == "hired":
            channel_map[ch]["hired"] += 1

    analytics.by_channel = [
        ChannelConversion(
            channel=ch,
            conversion_rate=round(d["responded"] / d["total"] * 100, 1) if d["total"] else 0,
            **d,
        )
        for ch, d in sorted(channel_map.items(), key=lambda x: x[1]["total"], reverse=True)
    ]

    # === By warmth tier ===
    tier_map: dict[str, dict] = {"hot": {"total": 0, "success": 0}, "warm": {"total": 0, "success": 0}, "cool": {"total": 0, "success": 0}}
    warmth_scores: list[float] = []
    for r in requests:
        ws = r.get("warmth_score")
        if ws is not None:
            ws = float(ws)
            warmth_scores.append(ws)
            tier = "hot" if ws >= 70 else "warm" if ws >= 40 else "cool"
            tier_map[tier]["total"] += 1
            if r["status"] in {"referral_submitted", "interview_secured", "hired"}:
                tier_map[tier]["success"] += 1

    analytics.by_warmth_tier = [
        WarmthTierStats(
            tier=tier,
            total=d["total"],
            success_count=d["success"],
            success_rate=round(d["success"] / d["total"] * 100, 1) if d["total"] else 0,
        )
        for tier, d in tier_map.items()
        if d["total"] > 0
    ]

    if warmth_scores:
        analytics.avg_warmth_score = round(sum(warmth_scores) / len(warmth_scores), 1)

    # === Top companies ===
    company_map: dict[str, dict] = {}
    response_days: list[float] = []
    for r in requests:
        comp = r.get("target_company", "Unknown")
        comp_norm = r.get("target_company_normalized", comp.lower())
        if comp_norm not in company_map:
            company_map[comp_norm] = {"company": comp, "total": 0, "responses": 0, "days": []}
        company_map[comp_norm]["total"] += 1
        if r.get("response_received_at"):
            company_map[comp_norm]["responses"] += 1
            # Calculate response time
            if r.get("message_sent_at"):
                try:
                    sent_at = datetime.fromisoformat(r["message_sent_at"])
                    resp_at = datetime.fromisoformat(r["response_received_at"])
                    days = (resp_at - sent_at).total_seconds() / 86400
                    company_map[comp_norm]["days"].append(days)
                    response_days.append(days)
                except (ValueError, TypeError):
                    pass

    top_companies = sorted(company_map.items(), key=lambda x: x[1]["total"], reverse=True)[:10]
    analytics.top_companies = [
        CompanyResponsiveness(
            company=d["company"],
            company_normalized=comp_norm,
            total_requests=d["total"],
            responses=d["responses"],
            avg_response_days=round(sum(d["days"]) / len(d["days"]), 1) if d["days"] else None,
            response_rate=round(d["responses"] / d["total"] * 100, 1) if d["total"] else 0,
        )
        for comp_norm, d in top_companies
    ]

    if response_days:
        analytics.avg_days_to_response = round(sum(response_days) / len(response_days), 1)

    # === Weekly activity (last 8 weeks) ===
    now = datetime.now(timezone.utc)
    weeks: list[WeeklyActivity] = []
    for i in range(7, -1, -1):
        week_start = now - timedelta(weeks=i)
        week_end = week_start + timedelta(weeks=1)
        label = week_start.strftime("%b %d")

        s = sum(1 for r in requests if r.get("message_sent_at") and week_start <= datetime.fromisoformat(r["message_sent_at"]).replace(tzinfo=timezone.utc) < week_end)
        resp = sum(1 for r in requests if r.get("response_received_at") and week_start <= datetime.fromisoformat(r["response_received_at"]).replace(tzinfo=timezone.utc) < week_end)
        ref = sum(1 for r in requests if r.get("referral_submitted_at") and week_start <= datetime.fromisoformat(r["referral_submitted_at"]).replace(tzinfo=timezone.utc) < week_end)

        weeks.append(WeeklyActivity(week=label, sent=s, responses=resp, referrals=ref))

    analytics.weekly_activity = weeks

    return analytics
