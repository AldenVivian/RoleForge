"""Referral message API routes.

Handles AI-generated referral message drafting, editing, regeneration,
and finalization.
"""

from __future__ import annotations

from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from supabase import Client

from app.api.deps import get_current_user, get_supabase_admin, get_ai_provider
from app.models.referral import (
    MessageDraftGenerate,
    MessageDraftUpdate,
    MessageDraftRegenerate,
    MessageDraftFinalize,
    MessageDraftResponse,
)
from app.models.user import UserProfile
from app.services.ai.base import AIProvider
from app.services.referral_message_service import generate_message, regenerate_message

router = APIRouter(prefix="/referrals/messages", tags=["referral-messages"])


@router.post("/generate", response_model=MessageDraftResponse)
async def generate_draft(
    body: MessageDraftGenerate,
    user: UserProfile = Depends(get_current_user),
    supabase: Client = Depends(get_supabase_admin),
    ai: AIProvider | None = Depends(get_ai_provider),
):
    """Generate an AI-drafted referral message."""
    if not ai:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="AI provider not configured",
        )

    result = await generate_message(
        supabase=supabase,
        ai_provider=ai,
        user_id=str(user.id),
        request_id=str(body.referral_request_id),
        channel=body.channel,
        template_type=body.template_type,
        is_follow_up=body.is_follow_up,
    )

    # Store the draft in message_drafts table
    insert_data = {
        "referral_request_id": str(body.referral_request_id),
        "user_id": str(user.id),
        "template_type": result["template_type"],
        "subject_line": result.get("subject_line"),
        "message_body": result["message_body"],
        "generation_context": result["generation_context"],
        "ai_provider": result.get("ai_provider"),
    }

    db_result = (
        supabase.table("message_drafts")
        .insert(insert_data)
        .execute()
    )

    if not db_result.data:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to save message draft",
        )

    # Update referral request status to message_drafted if currently identified
    req_result = (
        supabase.table("referral_requests")
        .select("status")
        .eq("id", str(body.referral_request_id))
        .eq("user_id", str(user.id))
        .maybe_single()
        .execute()
    )
    if req_result.data and req_result.data["status"] == "identified":
        supabase.table("referral_requests").update({
            "status": "message_drafted",
            "updated_at": datetime.now(timezone.utc).isoformat(),
        }).eq("id", str(body.referral_request_id)).execute()

    return MessageDraftResponse(**db_result.data[0])


@router.get("/{draft_id}", response_model=MessageDraftResponse)
async def get_draft(
    draft_id: str,
    user: UserProfile = Depends(get_current_user),
    supabase: Client = Depends(get_supabase_admin),
):
    """Get a specific message draft."""
    result = (
        supabase.table("message_drafts")
        .select("*")
        .eq("id", draft_id)
        .eq("user_id", str(user.id))
        .maybe_single()
        .execute()
    )

    if not result.data:
        raise HTTPException(status_code=404, detail="Message draft not found")

    return MessageDraftResponse(**result.data)


@router.get("/request/{request_id}", response_model=list[MessageDraftResponse])
async def get_drafts_for_request(
    request_id: str,
    user: UserProfile = Depends(get_current_user),
    supabase: Client = Depends(get_supabase_admin),
):
    """Get all message drafts for a referral request."""
    result = (
        supabase.table("message_drafts")
        .select("*")
        .eq("referral_request_id", request_id)
        .eq("user_id", str(user.id))
        .order("created_at", desc=True)
        .execute()
    )

    return [MessageDraftResponse(**row) for row in (result.data or [])]


@router.put("/{draft_id}", response_model=MessageDraftResponse)
async def update_draft(
    draft_id: str,
    body: MessageDraftUpdate,
    user: UserProfile = Depends(get_current_user),
    supabase: Client = Depends(get_supabase_admin),
):
    """Save user edits to a message draft."""
    result = (
        supabase.table("message_drafts")
        .update({"message_body_edited": body.message_body_edited})
        .eq("id", draft_id)
        .eq("user_id", str(user.id))
        .execute()
    )

    if not result.data:
        raise HTTPException(status_code=404, detail="Message draft not found")

    return MessageDraftResponse(**result.data[0])


@router.post("/{draft_id}/regenerate", response_model=MessageDraftResponse)
async def regenerate_draft(
    draft_id: str,
    body: MessageDraftRegenerate,
    user: UserProfile = Depends(get_current_user),
    supabase: Client = Depends(get_supabase_admin),
    ai: AIProvider | None = Depends(get_ai_provider),
):
    """Regenerate a message draft with optional user feedback."""
    if not ai:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="AI provider not configured",
        )

    regen = await regenerate_message(
        supabase=supabase,
        ai_provider=ai,
        user_id=str(user.id),
        draft_id=draft_id,
        feedback=body.feedback,
    )

    # Update the draft in place
    result = (
        supabase.table("message_drafts")
        .update({
            "message_body": regen["message_body"],
            "message_body_edited": None,  # clear user edits on regenerate
            "version": regen["version"],
        })
        .eq("id", draft_id)
        .eq("user_id", str(user.id))
        .execute()
    )

    if not result.data:
        raise HTTPException(status_code=404, detail="Message draft not found")

    return MessageDraftResponse(**result.data[0])


@router.put("/{draft_id}/finalize", response_model=MessageDraftResponse)
async def finalize_draft(
    draft_id: str,
    body: MessageDraftFinalize,
    user: UserProfile = Depends(get_current_user),
    supabase: Client = Depends(get_supabase_admin),
):
    """Mark a draft as finalized and record the send channel.

    Also updates the referral request status to 'message_sent'.
    """
    now = datetime.now(timezone.utc)

    # Finalize the draft
    result = (
        supabase.table("message_drafts")
        .update({
            "is_finalized": True,
            "sent_via": body.sent_via,
        })
        .eq("id", draft_id)
        .eq("user_id", str(user.id))
        .execute()
    )

    if not result.data:
        raise HTTPException(status_code=404, detail="Message draft not found")

    draft = result.data[0]

    # Update the referral request to message_sent
    req_result = (
        supabase.table("referral_requests")
        .select("status, status_history")
        .eq("id", draft["referral_request_id"])
        .eq("user_id", str(user.id))
        .maybe_single()
        .execute()
    )

    if req_result.data and req_result.data["status"] in ("identified", "message_drafted"):
        history = req_result.data.get("status_history") or []
        history.append({
            "status": "message_sent",
            "changed_at": now.isoformat(),
            "note": f"Message sent via {body.sent_via}",
        })

        # Schedule first follow-up (7 days)
        from app.services.referral_tracking_service import compute_next_follow_up
        next_follow_up = compute_next_follow_up("message_sent", now, 0)

        supabase.table("referral_requests").update({
            "status": "message_sent",
            "status_history": history,
            "message_sent_at": now.isoformat(),
            "message_channel": body.sent_via,
            "next_follow_up_at": next_follow_up.isoformat() if next_follow_up else None,
            "updated_at": now.isoformat(),
        }).eq("id", draft["referral_request_id"]).execute()

    return MessageDraftResponse(**draft)
