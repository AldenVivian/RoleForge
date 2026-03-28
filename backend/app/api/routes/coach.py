from __future__ import annotations

import json

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
from supabase import Client

from app.api.deps import get_ai_provider, get_current_user, get_supabase_admin
from app.models.chat import (
    ChatMessageResponse,
    ChatRequest,
    ChatSessionResponse,
    ChatSessionSummary,
)
from app.models.user import UserProfile
from app.services.ai.base import AIProvider
from app.services.coach import CoachService
from app.services.rate_limiter import check_rate_limit

# Rate limit: 20 messages per 10-minute window per user
COACH_RATE_LIMIT = 20
COACH_RATE_WINDOW = 600  # 10 minutes in seconds

router = APIRouter()


def _get_coach(
    ai: AIProvider | None, supabase: Client
) -> CoachService:
    if ai is None:
        raise HTTPException(
            status_code=503,
            detail="AI provider is not configured. Set AI_PROVIDER and the corresponding API key.",
        )
    return CoachService(ai=ai, supabase=supabase)


@router.post("/coach/chat")
async def chat(
    request: ChatRequest,
    user: UserProfile = Depends(get_current_user),
    supabase: Client = Depends(get_supabase_admin),
    ai: AIProvider | None = Depends(get_ai_provider),
):
    """Send a message and receive a streaming AI response via SSE."""
    # Rate limit check
    allowed, remaining = await check_rate_limit(
        key=f"coach:{user.id}",
        max_requests=COACH_RATE_LIMIT,
        window_seconds=COACH_RATE_WINDOW,
    )
    if not allowed:
        raise HTTPException(
            status_code=429,
            detail=f"Rate limit exceeded. Maximum {COACH_RATE_LIMIT} messages per {COACH_RATE_WINDOW // 60} minutes.",
        )

    coach = _get_coach(ai, supabase)

    # Resolve or create session
    session_id = request.session_id
    if not session_id:
        # Resolve company_id from slug if provided
        company_id = None
        if request.company_slug:
            company_result = (
                supabase.table("companies")
                .select("id")
                .eq("slug", request.company_slug)
                .maybe_single()
                .execute()
            )
            if company_result.data:
                company_id = company_result.data["id"]

        session = await coach.create_session(
            user_id=str(user.id),
            context=request.context,
            company_id=company_id,
            job_id=request.job_id,
        )
        session_id = session["id"]

    # Load company data if session has a company_id
    company: dict | None = None
    session_data = await coach.get_session(str(session_id), str(user.id))
    if session_data and session_data.get("company_id"):
        company_result = (
            supabase.table("companies")
            .select("*")
            .eq("id", session_data["company_id"])
            .maybe_single()
            .execute()
        )
        if company_result.data:
            company = company_result.data

    # Load job data if available
    job: dict | None = None
    job_id = request.job_id or (session_data.get("job_id") if session_data else None)
    if job_id:
        job_result = (
            supabase.table("jobs")
            .select("*")
            .eq("id", str(job_id))
            .maybe_single()
            .execute()
        )
        if job_result.data:
            job = job_result.data

    profile = user.model_dump(mode="json")

    async def event_generator():
        async for chunk in coach.stream_response(
            session_id=str(session_id),
            user_message=request.message,
            profile=profile,
            company=company,
            job=job,
        ):
            data = json.dumps({"content": chunk})
            yield f"data: {data}\n\n"

        # Send completion event with session ID
        done_data = json.dumps({"done": True, "session_id": str(session_id)})
        yield f"data: {done_data}\n\n"

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )


@router.get("/coach/sessions", response_model=list[ChatSessionSummary])
async def list_sessions(
    user: UserProfile = Depends(get_current_user),
    supabase: Client = Depends(get_supabase_admin),
    ai: AIProvider | None = Depends(get_ai_provider),
):
    """List the current user's chat sessions."""
    coach = _get_coach(ai, supabase)
    sessions = await coach.list_sessions(str(user.id))
    return [ChatSessionSummary(**s) for s in sessions]


@router.get("/coach/sessions/{session_id}", response_model=ChatSessionResponse)
async def get_session(
    session_id: str,
    user: UserProfile = Depends(get_current_user),
    supabase: Client = Depends(get_supabase_admin),
    ai: AIProvider | None = Depends(get_ai_provider),
):
    """Get a chat session with its full message history."""
    coach = _get_coach(ai, supabase)
    session = await coach.get_session(session_id, str(user.id))

    if not session:
        raise HTTPException(status_code=404, detail="Session not found")

    messages = [ChatMessageResponse(**m) for m in session.get("messages", [])]
    session["messages"] = messages
    return ChatSessionResponse(**session)


@router.delete("/coach/sessions/{session_id}")
async def delete_session(
    session_id: str,
    user: UserProfile = Depends(get_current_user),
    supabase: Client = Depends(get_supabase_admin),
    ai: AIProvider | None = Depends(get_ai_provider),
):
    """Delete a chat session."""
    coach = _get_coach(ai, supabase)
    deleted = await coach.delete_session(session_id, str(user.id))

    if not deleted:
        raise HTTPException(status_code=404, detail="Session not found")

    return {"status": "deleted"}
