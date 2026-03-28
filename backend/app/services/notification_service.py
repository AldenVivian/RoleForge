from __future__ import annotations

from datetime import datetime, timezone

from supabase import Client


async def create_notification(
    supabase: Client,
    user_id: str,
    type: str,
    title: str,
    body: str | None = None,
    metadata: dict | None = None,
) -> dict:
    """Create a notification for a user."""
    data = {
        "user_id": user_id,
        "type": type,
        "title": title,
        "body": body,
        "metadata": metadata or {},
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    result = supabase.table("notifications").insert(data).execute()
    return result.data[0] if result.data else {}
