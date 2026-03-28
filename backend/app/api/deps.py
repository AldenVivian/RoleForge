from __future__ import annotations

from fastapi import Depends, Header, HTTPException, status
from supabase import Client

from app.db.supabase import get_anon_client, get_service_client
from app.models.user import UserProfile
from app.services.ai.base import AIProvider
from app.services.ai.factory import get_ai_provider as _create_ai_provider


def get_supabase() -> Client:
    """Anon Supabase client (respects RLS)."""
    return get_anon_client()


def get_supabase_admin() -> Client:
    """Service role client (bypasses RLS). Use only for background/admin ops."""
    return get_service_client()


async def get_current_user(
    authorization: str = Header(..., description="Bearer <supabase_jwt>"),
    supabase: Client = Depends(get_supabase),
) -> UserProfile:
    """Validate Supabase JWT and return the authenticated user's profile."""
    if not authorization.startswith("Bearer "):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid authorization header format",
        )

    token = authorization.removeprefix("Bearer ").strip()

    try:
        auth_response = supabase.auth.get_user(token)
        if not auth_response or not auth_response.user:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid or expired token",
            )
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired token",
        )

    user_id = auth_response.user.id

    # Use service client for profile lookup — the anon singleton doesn't
    # carry the user's JWT so RLS would block the query.
    admin = get_service_client()
    try:
        result = (
            admin.table("profiles")
            .select("*")
            .eq("id", user_id)
            .maybe_single()
            .execute()
        )
    except Exception:
        result = None

    if not result or not result.data:
        # Profile doesn't exist yet — return minimal profile
        return UserProfile(
            id=user_id,
            email=auth_response.user.email or "",
            full_name=None,
        )

    return UserProfile(**result.data)


def get_ai_provider() -> AIProvider | None:
    """Get the configured AI provider instance. Returns None if no API key is set."""
    return _create_ai_provider()
