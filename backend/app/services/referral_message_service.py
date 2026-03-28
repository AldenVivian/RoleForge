"""Referral message generation service.

Assembles context from user profile, connection, job, and referral request,
then calls the AI provider to draft personalized referral messages.
"""

from __future__ import annotations

from datetime import datetime, timezone
from uuid import UUID

from app.services.ai.base import AIProvider
from app.services.ai.prompts.referral import (
    SYSTEM_PROMPT,
    TEMPLATES,
    build_message_prompt,
    build_sender_summary,
    build_job_summary,
)


def _select_template(
    referral_channel: str,
    is_follow_up: bool = False,
    follow_up_count: int = 0,
) -> str:
    """Select the appropriate message template based on context."""
    if is_follow_up:
        return "follow_up_final" if follow_up_count >= 1 else "follow_up_gentle"

    channel_to_template = {
        "linkedin_1st": "warm_1st_degree",
        "linkedin_2nd": "cold_2nd_degree",
        "community": "community_referrer",
    }
    return channel_to_template.get(referral_channel, "warm_1st_degree")


async def _fetch_generation_context(
    supabase,
    user_id: str,
    request_id: str,
) -> dict:
    """Fetch all data needed to generate a referral message.

    Returns a dict with profile, connection/referrer, job, and request data.
    """
    admin = supabase

    # Fetch referral request
    req_result = (
        admin.table("referral_requests")
        .select("*")
        .eq("id", request_id)
        .eq("user_id", user_id)
        .maybe_single()
        .execute()
    )
    if not req_result.data:
        raise ValueError("Referral request not found")
    request = req_result.data

    # Fetch user profile
    profile_result = (
        admin.table("profiles")
        .select("*")
        .eq("id", user_id)
        .maybe_single()
        .execute()
    )
    profile = profile_result.data or {}

    # Fetch contact info (connection or referrer)
    contact_name = "the contact"
    contact_title = ""
    alma_mater = None

    if request.get("connection_id"):
        conn_result = (
            admin.table("referral_connections")
            .select("*")
            .eq("id", request["connection_id"])
            .maybe_single()
            .execute()
        )
        if conn_result.data:
            conn = conn_result.data
            contact_name = f"{conn.get('first_name', '')} {conn.get('last_name', '')}".strip()
            contact_title = conn.get("current_title", "")
    elif request.get("referrer_profile_id"):
        ref_result = (
            admin.table("referrer_profiles")
            .select("*")
            .eq("id", request["referrer_profile_id"])
            .maybe_single()
            .execute()
        )
        if ref_result.data:
            ref = ref_result.data
            contact_name = ref.get("display_name", "the referrer")
            contact_title = ref.get("job_title", "")
            alma_mater = ref.get("alma_mater")

    # Fetch job details if linked
    job = None
    if request.get("target_job_id"):
        job_result = (
            admin.table("jobs")
            .select("*")
            .eq("id", request["target_job_id"])
            .maybe_single()
            .execute()
        )
        if job_result.data:
            job = job_result.data

    # Build shared signals list — warmth_factors is always list[{key, label, points}]
    shared_signals = []
    warmth_factors = request.get("warmth_factors") or []
    if isinstance(warmth_factors, list):
        shared_signals = [f.get("label", "") for f in warmth_factors if f.get("label")]

    return {
        "profile": profile,
        "request": request,
        "contact_name": contact_name,
        "contact_title": contact_title,
        "alma_mater": alma_mater,
        "job": job,
        "shared_signals": shared_signals,
    }


async def generate_message(
    supabase,
    ai_provider: AIProvider,
    user_id: str,
    request_id: str,
    channel: str = "linkedin_dm",
    template_type: str | None = None,
    is_follow_up: bool = False,
) -> dict:
    """Generate an AI-drafted referral message.

    Returns a dict with the generated message and metadata for storage.
    """
    ctx = await _fetch_generation_context(supabase, user_id, request_id)
    request = ctx["request"]
    profile = ctx["profile"]

    # Auto-select template if not specified
    if not template_type:
        template_type = _select_template(
            request.get("referral_channel", "linkedin_1st"),
            is_follow_up=is_follow_up,
            follow_up_count=request.get("follow_up_count", 0),
        )

    # Check if template uses alma_mater and we have it
    if template_type == "alumni_network" and not ctx["alma_mater"]:
        # Fall back to appropriate non-alumni template
        template_type = _select_template(request.get("referral_channel", "linkedin_1st"))

    sender_summary = build_sender_summary(profile)
    job_summary = build_job_summary(ctx["job"])

    # Days since sent (for follow-ups)
    days_since_sent = 0
    if request.get("message_sent_at"):
        sent_at = datetime.fromisoformat(request["message_sent_at"])
        days_since_sent = (datetime.now(timezone.utc) - sent_at).days

    # Build prompt context
    prompt_context = {
        "sender_name": profile.get("full_name") or "the candidate",
        "contact_name": ctx["contact_name"],
        "contact_title": ctx["contact_title"] or "a professional",
        "target_company": request.get("target_company", "the company"),
        "target_role": request.get("target_role_title") or "an open role",
        "shared_signals": ", ".join(ctx["shared_signals"]) if ctx["shared_signals"] else "None identified",
        "channel": channel,
        "sender_summary": sender_summary,
        "job_summary": job_summary,
        "intermediary_name": request.get("intermediary_name") or "a mutual contact",
        "alma_mater": ctx["alma_mater"] or "",
        "days_since_sent": str(days_since_sent),
    }

    prompt = build_message_prompt(template_type, prompt_context)

    # Call AI provider
    message_body = await ai_provider.chat(
        messages=[{"role": "user", "content": prompt}],
        system=SYSTEM_PROMPT,
        temperature=0.7,
        max_tokens=1024,
    )

    # Build generation context for storage (enables regeneration)
    generation_context = {
        "template_type": template_type,
        "channel": channel,
        "contact_name": ctx["contact_name"],
        "contact_title": ctx["contact_title"],
        "target_company": request.get("target_company"),
        "target_role": request.get("target_role_title"),
        "shared_signals": ctx["shared_signals"],
        "is_follow_up": is_follow_up,
    }

    # Generate subject line for email
    subject_line = None
    if channel == "email":
        subject_line = await ai_provider.chat(
            messages=[{
                "role": "user",
                "content": (
                    f"Write a short, professional email subject line (under 60 characters) "
                    f"for a referral request to {ctx['contact_name']} at {request.get('target_company')} "
                    f"for the {request.get('target_role_title', 'open')} role. "
                    f"Return ONLY the subject line text, nothing else."
                ),
            }],
            system=SYSTEM_PROMPT,
            temperature=0.5,
            max_tokens=100,
        )

    return {
        "referral_request_id": request_id,
        "user_id": user_id,
        "template_type": template_type,
        "subject_line": subject_line,
        "message_body": message_body.strip(),
        "generation_context": generation_context,
        "ai_provider": ai_provider.__class__.__name__,
    }


async def regenerate_message(
    supabase,
    ai_provider: AIProvider,
    user_id: str,
    draft_id: str,
    feedback: str | None = None,
) -> dict:
    """Regenerate a message with optional user feedback.

    Returns the new message body and updated metadata.
    """
    # Fetch existing draft
    result = (
        supabase.table("message_drafts")
        .select("*")
        .eq("id", draft_id)
        .eq("user_id", user_id)
        .maybe_single()
        .execute()
    )
    if not result.data:
        raise ValueError("Message draft not found")

    draft = result.data
    gen_ctx = draft.get("generation_context") or {}

    # Rebuild prompt from stored context
    template_type = gen_ctx.get("template_type", "warm_1st_degree")

    # Fetch fresh context
    ctx = await _fetch_generation_context(
        supabase, user_id, draft["referral_request_id"]
    )
    profile = ctx["profile"]

    sender_summary = build_sender_summary(profile)
    job_summary = build_job_summary(ctx["job"])

    days_since_sent = 0
    request = ctx["request"]
    if request.get("message_sent_at"):
        sent_at = datetime.fromisoformat(request["message_sent_at"])
        days_since_sent = (datetime.now(timezone.utc) - sent_at).days

    prompt_context = {
        "sender_name": profile.get("full_name") or "the candidate",
        "contact_name": ctx["contact_name"],
        "contact_title": ctx["contact_title"] or "a professional",
        "target_company": request.get("target_company", "the company"),
        "target_role": request.get("target_role_title") or "an open role",
        "shared_signals": ", ".join(ctx["shared_signals"]) if ctx["shared_signals"] else "None identified",
        "channel": gen_ctx.get("channel", "linkedin_dm"),
        "sender_summary": sender_summary,
        "job_summary": job_summary,
        "intermediary_name": request.get("intermediary_name") or "a mutual contact",
        "alma_mater": ctx.get("alma_mater") or "",
        "days_since_sent": str(days_since_sent),
    }

    prompt = build_message_prompt(template_type, prompt_context)

    # Append feedback if provided
    if feedback:
        prompt += f"\n\nUser feedback on previous draft: {feedback}\nPlease adjust the message accordingly."

    # Also include previous draft for reference
    previous = draft.get("message_body_edited") or draft.get("message_body", "")
    if previous:
        prompt += f"\n\nPrevious draft (for reference, generate a new version):\n{previous}"

    message_body = await ai_provider.chat(
        messages=[{"role": "user", "content": prompt}],
        system=SYSTEM_PROMPT,
        temperature=0.8,  # slightly higher for variety
        max_tokens=1024,
    )

    return {
        "message_body": message_body.strip(),
        "version": (draft.get("version") or 1) + 1,
    }
