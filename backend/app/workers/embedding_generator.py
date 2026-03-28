from __future__ import annotations

import asyncio

from celery import shared_task
from app.db.supabase import get_service_client
from app.logging_config import get_logger
from app.services.ai.factory import get_ai_provider
from app.services.resume import build_embedding_text

logger = get_logger(__name__)


@shared_task(name="app.workers.embedding_generator.generate_embeddings")
def generate_embeddings(batch_size: int = 50) -> dict:
    """Generate embeddings for jobs that don't have them yet."""
    return asyncio.run(_generate_embeddings(batch_size))


async def _generate_embeddings(batch_size: int) -> dict:
    supabase = get_service_client()
    ai = get_ai_provider()

    # Fetch jobs without embeddings
    result = (
        supabase.table("jobs")
        .select("id, title, company_name, location, skills_required, description")
        .is_("embedding", "null")
        .eq("is_active", True)
        .limit(batch_size)
        .execute()
    )

    if not result.data:
        return {"processed": 0, "errors": 0}

    if not ai:
        logger.warning("embedding_generation_skipped", reason="no_ai_provider")
        return {"processed": 0, "errors": 0, "skipped": "no_ai_provider"}

    processed = 0
    errors = 0

    for job in result.data:
        try:
            text = build_embedding_text(job)
            if not text:
                continue

            embedding = await ai.embed(text)

            supabase.table("jobs").update(
                {"embedding": embedding}
            ).eq("id", job["id"]).execute()

            processed += 1
        except Exception:
            logger.error("embedding_generation_failed", job_id=job["id"], exc_info=True)
            errors += 1

    logger.info("embedding_generation_complete", processed=processed, errors=errors)
    return {"processed": processed, "errors": errors}


@shared_task(name="app.workers.embedding_generator.decay_freshness")
def decay_freshness() -> dict:
    """Decay freshness scores for aging job listings and deactivate stale ones."""
    from datetime import datetime, timedelta, timezone

    supabase = get_service_client()
    now = datetime.now(timezone.utc)

    # Decay freshness: reduce by ~3 points per day for active listings
    # posted more than 7 days ago
    seven_days_ago = (now - timedelta(days=7)).isoformat()
    try:
        supabase.rpc("decay_job_freshness").execute()
    except Exception:
        # If the RPC function doesn't exist, do it manually:
        # Fetch active jobs older than 7 days and reduce freshness
        old_jobs = (
            supabase.table("jobs")
            .select("id, freshness_score")
            .eq("is_active", True)
            .lt("posted_at", seven_days_ago)
            .gt("freshness_score", 0)
            .limit(500)
            .execute()
        )
        for job in old_jobs.data or []:
            new_score = max(0, (job.get("freshness_score") or 100) - 3)
            supabase.table("jobs").update(
                {"freshness_score": new_score}
            ).eq("id", job["id"]).execute()
        logger.info("freshness_manual_decay", jobs_decayed=len(old_jobs.data or []))

    # Deactivate jobs older than 30 days
    cutoff = (now - timedelta(days=30)).isoformat()
    result = (
        supabase.table("jobs")
        .update({"is_active": False})
        .eq("is_active", True)
        .lt("posted_at", cutoff)
        .execute()
    )

    deactivated = len(result.data) if result.data else 0
    logger.info("freshness_decay_complete", deactivated=deactivated)
    return {"deactivated": deactivated}
