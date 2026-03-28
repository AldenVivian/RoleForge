from __future__ import annotations

import logging
import uuid

from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, status
from pydantic import BaseModel
from supabase import Client

from app.api.deps import get_current_user, get_supabase, get_ai_provider
from app.models.user import ProfileCreate, ProfileUpdate, UserProfile
from app.services.ai.base import AIProvider
from app.services.fresher_resume import generate_fresher_resume
from app.services.resume import parse_resume

logger = logging.getLogger(__name__)

router = APIRouter()


@router.get("/profile", response_model=UserProfile)
async def get_profile(
    user: UserProfile = Depends(get_current_user),
):
    """Get the current user's profile."""
    return user


@router.post("/profile", response_model=UserProfile, status_code=status.HTTP_201_CREATED)
async def create_profile(
    body: ProfileCreate,
    user: UserProfile = Depends(get_current_user),
    supabase: Client = Depends(get_supabase),
):
    """Create or upsert the user's profile."""
    data = {
        "id": str(user.id),
        "email": user.email,
        **body.model_dump(mode="json"),
    }

    result = supabase.table("profiles").upsert(data).execute()

    if not result.data:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to create profile",
        )

    return UserProfile(**result.data[0])


@router.put("/profile", response_model=UserProfile)
async def update_profile(
    body: ProfileUpdate,
    user: UserProfile = Depends(get_current_user),
    supabase: Client = Depends(get_supabase),
):
    """Update the current user's profile."""
    update_data = body.model_dump(mode="json", exclude_none=True)

    if not update_data:
        return user

    result = (
        supabase.table("profiles")
        .update(update_data)
        .eq("id", str(user.id))
        .execute()
    )

    if not result.data:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Profile not found",
        )

    return UserProfile(**result.data[0])


@router.post("/profile/resume", response_model=UserProfile)
async def upload_resume(
    file: UploadFile = File(...),
    user: UserProfile = Depends(get_current_user),
    supabase: Client = Depends(get_supabase),
    ai: AIProvider | None = Depends(get_ai_provider),
):
    """Upload a resume file (PDF or DOCX) to Supabase Storage and parse it."""
    # Validate file type
    allowed_types = {
        "application/pdf",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    }
    if file.content_type not in allowed_types:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only PDF and DOCX files are accepted",
        )

    # Validate file size (10MB max)
    contents = await file.read()
    if len(contents) > 10 * 1024 * 1024:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="File size must be less than 10MB",
        )

    # Upload to Supabase Storage
    file_ext = file.filename.rsplit(".", 1)[-1] if file.filename else "pdf"
    storage_path = f"{user.id}/{uuid.uuid4()}.{file_ext}"

    supabase.storage.from_("resumes").upload(
        path=storage_path,
        file=contents,
        file_options={"content-type": file.content_type},
    )

    # Parse resume with AI (non-blocking — upload succeeds even if parsing fails)
    update_data: dict = {"resume_url": storage_path}

    if ai:
        try:
            parsed = await parse_resume(ai, contents, file.content_type or "application/pdf")
            update_data["resume_parsed"] = parsed

            # Auto-populate profile fields from parsed resume if not already set
            if parsed.get("skills") and not user.skills:
                update_data["skills"] = parsed["skills"]
            if parsed.get("education") and not user.education:
                update_data["education"] = parsed["education"]
            if parsed.get("work_experience") and not user.work_experience:
                update_data["work_experience"] = parsed["work_experience"]
            if parsed.get("full_name") and not user.full_name:
                update_data["full_name"] = parsed["full_name"]
        except Exception:
            # Resume parsing failure shouldn't block the upload
            import logging
            logging.getLogger(__name__).warning(
                "Resume parsing failed for user %s, continuing with upload only",
                user.id,
                exc_info=True,
            )

    # Update profile with resume URL and parsed data
    result = (
        supabase.table("profiles")
        .update(update_data)
        .eq("id", str(user.id))
        .execute()
    )

    if not result.data:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to update profile with resume URL",
        )

    return UserProfile(**result.data[0])


@router.get("/profile/resume-template")
async def get_resume_template(
    user: UserProfile = Depends(get_current_user),
):
    """Generate a structured resume template for freshers.

    Returns section-ordered resume data with completeness scoring
    and improvement suggestions optimized for campus placements.
    """
    if not user.is_fresher:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Resume templates are currently available for freshers only",
        )

    profile_data = user.model_dump(mode="json")
    return generate_fresher_resume(profile_data)


class LinkedInSyncRequest(BaseModel):
    """LinkedIn OIDC user metadata sent from frontend after OAuth."""
    full_name: str | None = None
    email: str | None = None
    avatar_url: str | None = None
    linkedin_sub: str | None = None  # LinkedIn member ID from OIDC 'sub' claim


@router.post("/profile/sync-linkedin", response_model=UserProfile)
async def sync_linkedin_profile(
    body: LinkedInSyncRequest,
    user: UserProfile = Depends(get_current_user),
    supabase: Client = Depends(get_supabase),
):
    """Sync profile fields from LinkedIn OAuth metadata.

    Called by the frontend after LinkedIn OIDC login to populate
    profile fields that the DB trigger doesn't capture.
    Only fills in fields that are currently empty — never overwrites
    user-edited data.
    """
    update_data: dict = {
        "linkedin_connected": True,
    }

    # Build LinkedIn profile URL from the OIDC 'sub' (member ID) if we
    # don't already have a profile URL stored.
    if not user.linkedin_profile_url and body.linkedin_sub:
        update_data["linkedin_profile_url"] = (
            f"https://www.linkedin.com/in/{body.linkedin_sub}"
        )

    if not user.full_name and body.full_name:
        update_data["full_name"] = body.full_name

    if not update_data or len(update_data) == 1:
        # Only linkedin_connected — still update that flag
        pass

    try:
        result = (
            supabase.table("profiles")
            .update(update_data)
            .eq("id", str(user.id))
            .execute()
        )
    except Exception:
        logger.warning("Failed to sync LinkedIn profile for user %s", user.id, exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to sync LinkedIn profile",
        )

    if not result or not result.data:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Profile not found",
        )

    return UserProfile(**result.data[0])
