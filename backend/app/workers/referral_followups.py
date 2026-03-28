"""Referral follow-up worker.

Daily task (9 AM IST) that checks for overdue follow-ups,
auto-generates follow-up message drafts, and expires stale requests.
"""

from __future__ import annotations

import asyncio
from datetime import datetime, timezone

from celery import shared_task

from app.db.supabase import get_service_client
from app.logging_config import get_logger
from app.services.ai.factory import get_ai_provider
from app.services.referral_message_service import generate_message
from app.services.referral_tracking_service import (
    AUTO_EXPIRE_DAYS,
    build_status_entry,
)

logger = get_logger(__name__)


@shared_task(name="app.workers.referral_followups.check_follow_ups")
def check_follow_ups() -> dict:
    """Check for overdue referral follow-ups.

    - Finds requests where next_follow_up_at is in the past
    - Auto-expires requests that have been waiting too long (21+ days)
    - Auto-generates follow-up message drafts for actionable requests

    Returns summary stats.
    """
    return asyncio.run(_check_follow_ups())


async def _check_follow_ups() -> dict:
    supabase = get_service_client()
    ai = get_ai_provider()
    now = datetime.now(timezone.utc)
    now_iso = now.isoformat()

    stats = {
        "checked_at": now_iso,
        "overdue_found": 0,
        "auto_expired": 0,
        "drafts_generated": 0,
        "draft_errors": 0,
    }

    # Find all requests with overdue follow-ups
    result = (
        supabase.table("referral_requests")
        .select("*")
        .lte("next_follow_up_at", now_iso)
        .in_("status", ["message_sent", "response_received"])
        .execute()
    )

    overdue_requests = result.data or []
    stats["overdue_found"] = len(overdue_requests)

    for req in overdue_requests:
        request_id = req["id"]
        user_id = req["user_id"]
        follow_up_count = req.get("follow_up_count") or 0
        message_sent_at = req.get("message_sent_at")

        # Check if should auto-expire (21+ days since message sent, 2+ follow-ups)
        if message_sent_at and follow_up_count >= 2:
            sent_at = datetime.fromisoformat(message_sent_at)
            days_since = (now - sent_at).days

            if days_since >= AUTO_EXPIRE_DAYS:
                history = req.get("status_history") or []
                history.append(build_status_entry(
                    "expired",
                    f"Auto-expired after {days_since} days with no response",
                ))

                supabase.table("referral_requests").update({
                    "status": "expired",
                    "status_history": history,
                    "next_follow_up_at": None,
                    "updated_at": now_iso,
                }).eq("id", request_id).execute()

                stats["auto_expired"] += 1
                logger.info(
                    "auto_expired_referral_request",
                    request_id=request_id,
                    days_since=days_since,
                )
                continue

        # Auto-generate a follow-up message draft if AI is available
        if ai:
            try:
                # Determine the channel from the most recent draft, or default
                channel = "linkedin_dm"
                latest_draft = (
                    supabase.table("message_drafts")
                    .select("generation_context")
                    .eq("referral_request_id", request_id)
                    .order("created_at", desc=True)
                    .limit(1)
                    .execute()
                )
                if latest_draft.data:
                    gen_ctx = latest_draft.data[0].get("generation_context") or {}
                    channel = gen_ctx.get("channel", "linkedin_dm")

                # Generate follow-up draft
                draft_data = await generate_message(
                    supabase=supabase,
                    ai_provider=ai,
                    user_id=user_id,
                    request_id=request_id,
                    channel=channel,
                    is_follow_up=True,
                )

                # Store the draft
                supabase.table("message_drafts").insert({
                    **draft_data,
                    "created_at": now_iso,
                }).execute()

                stats["drafts_generated"] += 1
                logger.info(
                    "follow_up_draft_generated",
                    request_id=request_id,
                    follow_up_number=follow_up_count + 1,
                )
            except Exception:
                stats["draft_errors"] += 1
                logger.error(
                    "follow_up_draft_failed",
                    request_id=request_id,
                    exc_info=True,
                )
        else:
            logger.info(
                "follow_up_due_no_ai",
                request_id=request_id,
                company=req.get("target_company", "unknown"),
                follow_up_number=follow_up_count + 1,
            )

    logger.info(
        "follow_up_check_complete",
        overdue_found=stats["overdue_found"],
        auto_expired=stats["auto_expired"],
        drafts_generated=stats["drafts_generated"],
        draft_errors=stats["draft_errors"],
    )

    return stats


@shared_task(name="app.workers.referral_followups.reset_monthly_referrals")
def reset_monthly_referrals() -> dict:
    """Reset referrals_this_month counter on all referrer profiles.

    Runs on the 1st of every month.
    """
    supabase = get_service_client()

    result = (
        supabase.table("referrer_profiles")
        .update({"referrals_this_month": 0})
        .gt("referrals_this_month", 0)
        .execute()
    )

    count = len(result.data or [])
    logger.info("monthly_referral_reset", reset_count=count)

    return {"reset_count": count}
