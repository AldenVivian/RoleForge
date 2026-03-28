"""Celery beat schedule for job scrapers and maintenance tasks.

Rotates through multiple data sources:
- Remotive (free, no key) — remote tech jobs
- Greenhouse (free, no key) — top tech company job boards
- JSearch / RapidAPI (free tier, key required) — aggregates LinkedIn, Indeed, etc.
- Adzuna (free tier, key required) — India job aggregator
- Naukri (direct scrape, may be blocked) — fallback
- LinkedIn (direct scrape, may be blocked) — fallback
"""

from __future__ import annotations

import logging

from celery import Celery
from celery.schedules import crontab

from app.config import settings
from app.db.supabase import get_service_client

logger = logging.getLogger(__name__)

celery_app = Celery(
    "roleforge",
    broker=settings.REDIS_URL,
    backend=settings.REDIS_URL,
)

celery_app.conf.update(
    task_serializer="json",
    accept_content=["json"],
    result_serializer="json",
    timezone="Asia/Kolkata",
    enable_utc=True,
    task_track_started=True,
    task_acks_late=True,
    worker_prefetch_multiplier=1,
)

# Celery beat schedule — staggered to avoid overlapping.
celery_app.conf.beat_schedule = {
    # ── Free sources (no API key needed) ──────────────────
    "scrape-remotive-every-6h": {
        "task": "app.scrapers.scheduler.scrape_remotive",
        "schedule": crontab(minute=0, hour="*/6"),
    },
    "scrape-greenhouse-every-12h": {
        "task": "app.scrapers.scheduler.scrape_greenhouse",
        "schedule": crontab(minute=15, hour="*/12"),
    },
    # ── API-key sources (skip if key not configured) ──────
    "scrape-jsearch-every-6h": {
        "task": "app.scrapers.scheduler.scrape_jsearch",
        "schedule": crontab(minute=30, hour="*/6"),
    },
    "scrape-adzuna-every-6h": {
        "task": "app.scrapers.scheduler.scrape_adzuna",
        "schedule": crontab(minute=45, hour="*/6"),
    },
    # ── Direct scrape fallbacks (may get blocked) ─────────
    "scrape-naukri-every-6h": {
        "task": "app.scrapers.scheduler.scrape_naukri",
        "schedule": crontab(minute=0, hour="1,7,13,19"),
    },
    "scrape-linkedin-every-6h": {
        "task": "app.scrapers.scheduler.scrape_linkedin",
        "schedule": crontab(minute=30, hour="1,7,13,19"),
    },
}


# ── Free sources ──────────────────────────────────────────


@celery_app.task(name="app.scrapers.scheduler.scrape_remotive", bind=True, max_retries=2)
def scrape_remotive(self):
    """Scrape remote tech jobs from Remotive (free, no key)."""
    import asyncio
    from app.scrapers.remotive import RemotiveScraper

    async def _run():
        supabase = get_service_client()
        scraper = RemotiveScraper(supabase)
        return await scraper.run()

    try:
        count = asyncio.run(_run())
        logger.info("Remotive scrape completed: %d jobs stored", count)
        return {"source": "remotive", "jobs_stored": count}
    except Exception as exc:
        logger.exception("Remotive scrape failed")
        raise self.retry(exc=exc, countdown=60 * (self.request.retries + 1))


@celery_app.task(name="app.scrapers.scheduler.scrape_greenhouse", bind=True, max_retries=2)
def scrape_greenhouse(self):
    """Scrape jobs from Greenhouse ATS boards (free, no key)."""
    import asyncio
    from app.scrapers.greenhouse import GreenhouseScraper

    async def _run():
        supabase = get_service_client()
        scraper = GreenhouseScraper(supabase)
        return await scraper.run()

    try:
        count = asyncio.run(_run())
        logger.info("Greenhouse scrape completed: %d jobs stored", count)
        return {"source": "greenhouse", "jobs_stored": count}
    except Exception as exc:
        logger.exception("Greenhouse scrape failed")
        raise self.retry(exc=exc, countdown=60 * (self.request.retries + 1))


# ── API-key sources ───────────────────────────────────────


@celery_app.task(name="app.scrapers.scheduler.scrape_jsearch", bind=True, max_retries=2)
def scrape_jsearch(self, max_pages: int = 2):
    """Scrape jobs via JSearch/RapidAPI (requires RAPIDAPI_KEY)."""
    import asyncio
    from app.scrapers.jsearch import JSearchScraper

    if not settings.RAPIDAPI_KEY:
        logger.info("JSearch: RAPIDAPI_KEY not set, skipping")
        return {"source": "jsearch", "jobs_stored": 0, "skipped": True}

    async def _run():
        supabase = get_service_client()
        scraper = JSearchScraper(supabase)
        return await scraper.run(max_pages=max_pages)

    try:
        count = asyncio.run(_run())
        logger.info("JSearch scrape completed: %d jobs stored", count)
        return {"source": "jsearch", "jobs_stored": count}
    except Exception as exc:
        logger.exception("JSearch scrape failed")
        raise self.retry(exc=exc, countdown=60 * (self.request.retries + 1))


@celery_app.task(name="app.scrapers.scheduler.scrape_adzuna", bind=True, max_retries=2)
def scrape_adzuna(self, max_pages: int = 2):
    """Scrape jobs from Adzuna India (requires ADZUNA_APP_ID + ADZUNA_APP_KEY)."""
    import asyncio
    from app.scrapers.adzuna import AdzunaScraper

    if not settings.ADZUNA_APP_ID or not settings.ADZUNA_APP_KEY:
        logger.info("Adzuna: credentials not set, skipping")
        return {"source": "adzuna", "jobs_stored": 0, "skipped": True}

    async def _run():
        supabase = get_service_client()
        scraper = AdzunaScraper(supabase)
        return await scraper.run(max_pages=max_pages)

    try:
        count = asyncio.run(_run())
        logger.info("Adzuna scrape completed: %d jobs stored", count)
        return {"source": "adzuna", "jobs_stored": count}
    except Exception as exc:
        logger.exception("Adzuna scrape failed")
        raise self.retry(exc=exc, countdown=60 * (self.request.retries + 1))


# ── Direct scrape fallbacks ──────────────────────────────


@celery_app.task(name="app.scrapers.scheduler.scrape_naukri", bind=True, max_retries=2)
def scrape_naukri(self, max_pages: int = 3):
    """Scrape jobs from Naukri.com (direct, may be blocked)."""
    import asyncio
    from app.scrapers.naukri import NaukriScraper

    async def _run():
        supabase = get_service_client()
        scraper = NaukriScraper(supabase)
        return await scraper.run(max_pages=max_pages)

    try:
        count = asyncio.run(_run())
        logger.info("Naukri scrape completed: %d jobs stored", count)
        return {"source": "naukri", "jobs_stored": count}
    except Exception as exc:
        logger.exception("Naukri scrape failed")
        raise self.retry(exc=exc, countdown=60 * (self.request.retries + 1))


@celery_app.task(name="app.scrapers.scheduler.scrape_linkedin", bind=True, max_retries=2)
def scrape_linkedin(self, max_pages: int = 3):
    """Scrape jobs from LinkedIn India (direct, may be blocked)."""
    import asyncio
    from app.scrapers.linkedin import LinkedInScraper

    async def _run():
        supabase = get_service_client()
        scraper = LinkedInScraper(supabase)
        return await scraper.run(max_pages=max_pages)

    try:
        count = asyncio.run(_run())
        logger.info("LinkedIn scrape completed: %d jobs stored", count)
        return {"source": "linkedin", "jobs_stored": count}
    except Exception as exc:
        logger.exception("LinkedIn scrape failed")
        raise self.retry(exc=exc, countdown=60 * (self.request.retries + 1))


# ── Company insights (weekly) ────────────────────────────


@celery_app.task(name="app.scrapers.scheduler.scrape_glassdoor", bind=True, max_retries=2)
def scrape_glassdoor(self):
    """Weekly: scrape Glassdoor for company insights."""
    import asyncio
    from app.scrapers.glassdoor import GlassdoorScraper

    async def _run():
        supabase = get_service_client()
        companies = (
            supabase.table("companies")
            .select("name, slug")
            .order("last_scraped_at", desc=False, nullsfirst=True)
            .limit(20)
            .execute()
        )
        if not companies.data:
            return 0
        scraper = GlassdoorScraper(supabase)
        return await scraper.run(companies=[c["name"] for c in companies.data])

    try:
        count = asyncio.run(_run())
        logger.info("Glassdoor scrape completed: %d companies updated", count)
        return {"source": "glassdoor", "companies_updated": count}
    except Exception as exc:
        logger.exception("Glassdoor scrape failed")
        raise self.retry(exc=exc, countdown=120 * (self.request.retries + 1))


@celery_app.task(name="app.scrapers.scheduler.scrape_fishbowl", bind=True, max_retries=2)
def scrape_fishbowl(self):
    """Weekly: scrape Fishbowl for company discussion insights."""
    import asyncio
    from app.scrapers.fishbowl import FishbowlScraper

    async def _run():
        supabase = get_service_client()
        companies = (
            supabase.table("companies")
            .select("name, slug")
            .order("last_scraped_at", desc=False, nullsfirst=True)
            .limit(20)
            .execute()
        )
        if not companies.data:
            return 0
        scraper = FishbowlScraper(supabase)
        return await scraper.run(companies=[c["name"] for c in companies.data])

    try:
        count = asyncio.run(_run())
        logger.info("Fishbowl scrape completed: %d companies updated", count)
        return {"source": "fishbowl", "companies_updated": count}
    except Exception as exc:
        logger.exception("Fishbowl scrape failed")
        raise self.retry(exc=exc, countdown=120 * (self.request.retries + 1))
