"""Auth endpoints for the RoleForge Chrome extension.

The extension needs to authenticate with the RoleForge backend directly
(not via Supabase client SDK). These endpoints wrap Supabase GoTrue
to provide simple email/password login and token refresh.
"""

from __future__ import annotations

from fastapi import APIRouter, HTTPException, status
from pydantic import BaseModel

from app.db.supabase import get_anon_client

router = APIRouter()


class ExtensionLoginRequest(BaseModel):
    email: str
    password: str


class ExtensionLoginResponse(BaseModel):
    access_token: str
    refresh_token: str
    email: str
    expires_in: int


class ExtensionRefreshRequest(BaseModel):
    refresh_token: str


@router.post("/auth/extension-login", response_model=ExtensionLoginResponse)
async def extension_login(body: ExtensionLoginRequest):
    """Authenticate extension user via email/password.

    Wraps Supabase GoTrue sign-in to return a JWT the extension
    can use for API calls.
    """
    supabase = get_anon_client()

    try:
        result = supabase.auth.sign_in_with_password(
            {"email": body.email, "password": body.password}
        )
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=str(exc),
        )

    if not result.session:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password",
        )

    return ExtensionLoginResponse(
        access_token=result.session.access_token,
        refresh_token=result.session.refresh_token,
        email=result.user.email or body.email,
        expires_in=result.session.expires_in or 3600,
    )


@router.post("/auth/extension-refresh", response_model=ExtensionLoginResponse)
async def extension_refresh(body: ExtensionRefreshRequest):
    """Refresh an expired JWT using a refresh token."""
    supabase = get_anon_client()

    try:
        result = supabase.auth.refresh_session(body.refresh_token)
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=str(exc),
        )

    if not result.session:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired refresh token",
        )

    return ExtensionLoginResponse(
        access_token=result.session.access_token,
        refresh_token=result.session.refresh_token,
        email=result.user.email or "",
        expires_in=result.session.expires_in or 3600,
    )
