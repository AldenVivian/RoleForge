"""Referral request tracking service.

Manages the referral request state machine and follow-up scheduling.
"""

from __future__ import annotations

from datetime import datetime, timedelta, timezone

# IST offset
IST = timezone(timedelta(hours=5, minutes=30))

# Valid status transitions
VALID_TRANSITIONS: dict[str, list[str]] = {
    "identified": ["message_drafted", "expired", "declined"],
    "message_drafted": ["message_sent", "identified", "expired", "declined"],
    "message_sent": ["response_received", "expired", "declined"],
    "response_received": ["referral_submitted", "declined", "rejected"],
    "referral_submitted": ["interview_secured", "rejected"],
    "interview_secured": ["hired", "rejected"],
    "hired": [],
    "expired": ["identified"],  # can restart
    "declined": [],
    "rejected": [],
}

ALL_STATUSES = list(VALID_TRANSITIONS.keys())

# Follow-up schedule (days after message sent)
FOLLOW_UP_GENTLE_DAYS = 7
FOLLOW_UP_FINAL_DAYS = 14
AUTO_EXPIRE_DAYS = 21


def validate_transition(current: str, target: str) -> bool:
    """Check if a status transition is valid."""
    return target in VALID_TRANSITIONS.get(current, [])


def compute_next_follow_up(
    status: str,
    message_sent_at: datetime | None,
    follow_up_count: int,
) -> datetime | None:
    """Compute the next follow-up date based on current state.

    Returns None if no follow-up is needed.
    """
    if status != "message_sent" or not message_sent_at:
        return None

    if follow_up_count == 0:
        return message_sent_at + timedelta(days=FOLLOW_UP_GENTLE_DAYS)
    elif follow_up_count == 1:
        return message_sent_at + timedelta(days=FOLLOW_UP_FINAL_DAYS)

    # After 2 follow-ups, auto-expire
    return None


def build_status_entry(status: str, note: str | None = None) -> dict:
    """Create a status history entry."""
    return {
        "status": status,
        "changed_at": datetime.now(timezone.utc).isoformat(),
        "note": note,
    }


async def update_request_status(
    supabase,
    request_id: str,
    user_id: str,
    new_status: str,
    note: str | None = None,
) -> dict | None:
    """Update a referral request's status with validation and side effects.

    Returns the updated request or None if not found/invalid.
    """
    # Fetch current request
    result = (
        supabase.table("referral_requests")
        .select("*")
        .eq("id", request_id)
        .eq("user_id", user_id)
        .maybe_single()
        .execute()
    )

    if not result.data:
        return None

    current = result.data
    current_status = current["status"]

    if not validate_transition(current_status, new_status):
        raise ValueError(
            f"Invalid transition from '{current_status}' to '{new_status}'. "
            f"Valid transitions: {VALID_TRANSITIONS.get(current_status, [])}"
        )

    # Build update payload
    now = datetime.now(timezone.utc)
    history = current.get("status_history") or []
    history.append(build_status_entry(new_status, note))

    update_data: dict = {
        "status": new_status,
        "status_history": history,
        "updated_at": now.isoformat(),
    }

    # Side effects based on new status
    if new_status == "message_sent":
        update_data["message_sent_at"] = now.isoformat()
        follow_up = compute_next_follow_up(new_status, now, 0)
        if follow_up:
            update_data["next_follow_up_at"] = follow_up.isoformat()

    elif new_status == "response_received":
        update_data["response_received_at"] = now.isoformat()
        update_data["next_follow_up_at"] = None

    elif new_status == "referral_submitted":
        update_data["referral_submitted_at"] = now.isoformat()

    elif new_status in ("expired", "declined", "rejected", "hired"):
        update_data["next_follow_up_at"] = None

    result = (
        supabase.table("referral_requests")
        .update(update_data)
        .eq("id", request_id)
        .eq("user_id", user_id)
        .execute()
    )

    return result.data[0] if result.data else None


async def record_follow_up(
    supabase,
    request_id: str,
    user_id: str,
) -> dict | None:
    """Record that a follow-up was sent and schedule the next one."""
    result = (
        supabase.table("referral_requests")
        .select("*")
        .eq("id", request_id)
        .eq("user_id", user_id)
        .maybe_single()
        .execute()
    )

    if not result.data:
        return None

    current = result.data
    now = datetime.now(timezone.utc)
    new_count = (current.get("follow_up_count") or 0) + 1

    next_follow_up = compute_next_follow_up(
        current["status"],
        datetime.fromisoformat(current["message_sent_at"]) if current.get("message_sent_at") else None,
        new_count,
    )

    update_data: dict = {
        "last_followed_up_at": now.isoformat(),
        "follow_up_count": new_count,
        "updated_at": now.isoformat(),
    }

    if next_follow_up:
        update_data["next_follow_up_at"] = next_follow_up.isoformat()
    else:
        # No more follow-ups — auto-expire if no response after final follow-up
        if new_count >= 2:
            update_data["status"] = "expired"
            update_data["next_follow_up_at"] = None
            history = current.get("status_history") or []
            history.append(build_status_entry("expired", "Auto-expired after final follow-up"))
            update_data["status_history"] = history

    result = (
        supabase.table("referral_requests")
        .update(update_data)
        .eq("id", request_id)
        .eq("user_id", user_id)
        .execute()
    )

    return result.data[0] if result.data else None
