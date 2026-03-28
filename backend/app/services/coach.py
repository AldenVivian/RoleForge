"""Career coach service — orchestrates AI chat sessions with context-aware prompts."""

from __future__ import annotations

import logging
from datetime import datetime, timezone
from typing import AsyncIterator
from uuid import UUID

from supabase import Client

from app.services.ai.base import AIProvider
from app.services.ai.prompts.coach import get_system_prompt

logger = logging.getLogger(__name__)

# Maximum message history to send to the AI to avoid context overflow.
MAX_HISTORY_MESSAGES = 40


class CoachService:
    """Manages career coaching chat sessions with streaming AI responses."""

    def __init__(self, ai: AIProvider, supabase: Client) -> None:
        self.ai = ai
        self.supabase = supabase

    async def create_session(
        self,
        user_id: str,
        context: str = "general",
        company_id: str | None = None,
        job_id: str | None = None,
        title: str | None = None,
    ) -> dict:
        """Create a new chat session."""
        data: dict = {
            "user_id": user_id,
            "context": context,
            "title": title,
        }
        if company_id:
            data["company_id"] = company_id
        if job_id:
            data["job_id"] = job_id

        result = self.supabase.table("chat_sessions").insert(data).execute()
        return result.data[0]

    async def get_session(self, session_id: str, user_id: str) -> dict | None:
        """Fetch a session with its messages."""
        session_result = (
            self.supabase.table("chat_sessions")
            .select("*")
            .eq("id", session_id)
            .eq("user_id", user_id)
            .maybe_single()
            .execute()
        )

        if not session_result.data:
            return None

        session = session_result.data

        messages_result = (
            self.supabase.table("chat_messages")
            .select("*")
            .eq("session_id", session_id)
            .order("created_at", desc=False)
            .execute()
        )

        session["messages"] = messages_result.data or []
        return session

    async def list_sessions(self, user_id: str) -> list[dict]:
        """List user's chat sessions, most recent first."""
        result = (
            self.supabase.table("chat_sessions")
            .select("id, title, context, updated_at")
            .eq("user_id", user_id)
            .order("updated_at", desc=True)
            .limit(50)
            .execute()
        )
        return result.data or []

    async def delete_session(self, session_id: str, user_id: str) -> bool:
        """Delete a session and its messages (cascading)."""
        result = (
            self.supabase.table("chat_sessions")
            .delete()
            .eq("id", session_id)
            .eq("user_id", user_id)
            .execute()
        )
        return bool(result.data)

    async def _load_message_history(self, session_id: str) -> list[dict]:
        """Load message history for a session, truncating to MAX_HISTORY_MESSAGES."""
        result = (
            self.supabase.table("chat_messages")
            .select("role, content")
            .eq("session_id", session_id)
            .order("created_at", desc=False)
            .limit(MAX_HISTORY_MESSAGES)
            .execute()
        )
        return [{"role": m["role"], "content": m["content"]} for m in (result.data or [])]

    async def _store_message(self, session_id: str, role: str, content: str) -> None:
        """Store a message in the database."""
        self.supabase.table("chat_messages").insert({
            "session_id": session_id,
            "role": role,
            "content": content,
        }).execute()

    async def _update_session_timestamp(self, session_id: str) -> None:
        """Update session's updated_at timestamp."""
        self.supabase.table("chat_sessions").update({
            "updated_at": datetime.now(timezone.utc).isoformat(),
        }).eq("id", session_id).execute()

    async def _auto_title(self, session_id: str, first_message: str) -> None:
        """Auto-generate a session title from the first user message."""
        title = first_message[:80].strip()
        if len(first_message) > 80:
            title = title.rsplit(" ", 1)[0] + "..."

        self.supabase.table("chat_sessions").update({
            "title": title,
        }).eq("id", session_id).execute()

    async def stream_response(
        self,
        session_id: str,
        user_message: str,
        profile: dict,
        company: dict | None = None,
        job: dict | None = None,
    ) -> AsyncIterator[str]:
        """Stream an AI response for the given session.

        1. Loads message history
        2. Stores user message
        3. Builds system prompt with context
        4. Streams AI response
        5. Stores complete assistant response
        """
        # Load session to get context
        session_result = (
            self.supabase.table("chat_sessions")
            .select("context, title")
            .eq("id", session_id)
            .maybe_single()
            .execute()
        )
        session_context = "general"
        session_title = None
        if session_result.data:
            session_context = session_result.data.get("context", "general")
            session_title = session_result.data.get("title")

        # Load existing message history
        history = await self._load_message_history(session_id)

        # Store the new user message
        await self._store_message(session_id, "user", user_message)

        # Auto-title on first message
        if not session_title and not history:
            await self._auto_title(session_id, user_message)

        # Build AI messages list
        messages = history + [{"role": "user", "content": user_message}]

        # Build system prompt
        system_prompt = get_system_prompt(
            context=session_context,
            profile=profile,
            company=company,
            job=job,
        )

        # Stream the response and collect full text
        full_response: list[str] = []

        async for chunk in self.ai.chat_stream(
            messages=messages,
            system=system_prompt,
            temperature=0.7,
            max_tokens=2048,
        ):
            full_response.append(chunk)
            yield chunk

        # Store the complete assistant response
        assistant_text = "".join(full_response)
        if assistant_text.strip():
            await self._store_message(session_id, "assistant", assistant_text)

        # Update session timestamp
        await self._update_session_timestamp(session_id)
