from __future__ import annotations

from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel
from supabase import Client

from app.api.deps import get_current_user, get_supabase_admin
from app.models.notification import NotificationResponse, PaginatedNotifications
from app.models.user import UserProfile

router = APIRouter(prefix="/notifications", tags=["notifications"])


class UnreadCountResponse(BaseModel):
    count: int


@router.get("", response_model=PaginatedNotifications)
async def list_notifications(
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    is_read: bool | None = Query(None),
    user: UserProfile = Depends(get_current_user),
    supabase: Client = Depends(get_supabase_admin),
):
    """List notifications for the current user, optionally filtered by read status."""
    query = (
        supabase.table("notifications")
        .select("*", count="exact")
        .eq("user_id", str(user.id))
        .order("created_at", desc=True)
    )

    if is_read is not None:
        query = query.eq("is_read", is_read)

    result = query.range(skip, skip + limit - 1).execute()

    # Get unread count
    unread_result = (
        supabase.table("notifications")
        .select("id", count="exact")
        .eq("user_id", str(user.id))
        .eq("is_read", False)
        .execute()
    )

    items = [NotificationResponse(**row) for row in (result.data or [])]

    return PaginatedNotifications(
        items=items,
        total=result.count or 0,
        unread_count=unread_result.count or 0,
    )


@router.get("/unread-count", response_model=UnreadCountResponse)
async def get_unread_count(
    user: UserProfile = Depends(get_current_user),
    supabase: Client = Depends(get_supabase_admin),
):
    """Return the number of unread notifications for the current user."""
    result = (
        supabase.table("notifications")
        .select("id", count="exact")
        .eq("user_id", str(user.id))
        .eq("is_read", False)
        .execute()
    )

    return UnreadCountResponse(count=result.count or 0)


@router.put("/{notification_id}/read", response_model=NotificationResponse)
async def mark_as_read(
    notification_id: UUID,
    user: UserProfile = Depends(get_current_user),
    supabase: Client = Depends(get_supabase_admin),
):
    """Mark a single notification as read."""
    result = (
        supabase.table("notifications")
        .update({"is_read": True})
        .eq("id", str(notification_id))
        .eq("user_id", str(user.id))
        .execute()
    )

    if not result.data:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Notification not found",
        )

    return NotificationResponse(**result.data[0])


@router.post("/read-all", response_model=UnreadCountResponse)
async def mark_all_as_read(
    user: UserProfile = Depends(get_current_user),
    supabase: Client = Depends(get_supabase_admin),
):
    """Mark all notifications as read for the current user."""
    supabase.table("notifications").update({"is_read": True}).eq(
        "user_id", str(user.id)
    ).eq("is_read", False).execute()

    return UnreadCountResponse(count=0)


@router.delete("/{notification_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_notification(
    notification_id: UUID,
    user: UserProfile = Depends(get_current_user),
    supabase: Client = Depends(get_supabase_admin),
):
    """Delete a notification."""
    result = (
        supabase.table("notifications")
        .delete()
        .eq("id", str(notification_id))
        .eq("user_id", str(user.id))
        .execute()
    )

    if not result.data:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Notification not found",
        )
