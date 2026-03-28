from __future__ import annotations

from supabase import create_client, Client

from app.config import settings

# Anon client — respects RLS, used for user-scoped operations
_anon_client: Client | None = None

# Service role client — bypasses RLS, used for admin/background operations
_service_client: Client | None = None


def get_anon_client() -> Client:
    global _anon_client
    if _anon_client is None:
        _anon_client = create_client(settings.SUPABASE_URL, settings.SUPABASE_ANON_KEY)
    return _anon_client


def get_service_client() -> Client:
    global _service_client
    if _service_client is None:
        _service_client = create_client(
            settings.SUPABASE_URL, settings.SUPABASE_SERVICE_ROLE_KEY
        )
    return _service_client
