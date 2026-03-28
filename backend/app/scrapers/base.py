"""Base scraper with rate limiting, retry, proxy rotation, and error handling."""

from __future__ import annotations

import asyncio
import logging
import random
from abc import ABC, abstractmethod
from datetime import datetime, timezone

import httpx
from supabase import Client

from app.services.company_normalizer import normalize as normalize_company

logger = logging.getLogger(__name__)


class BaseScraper(ABC):
    """Abstract base class for job scrapers.

    Subclasses must implement `scrape()` which yields normalized job dicts.
    """

    source: str  # e.g. "naukri", "linkedin"
    base_url: str
    min_delay: float = 2.0  # seconds between requests
    max_delay: float = 5.0
    max_retries: int = 3
    timeout: float = 30.0

    def __init__(self, supabase: Client):
        self.supabase = supabase
        self._http_client: httpx.AsyncClient | None = None

    async def get_http_client(self) -> httpx.AsyncClient:
        if self._http_client is None or self._http_client.is_closed:
            self._http_client = httpx.AsyncClient(
                timeout=self.timeout,
                follow_redirects=True,
                headers={
                    "User-Agent": (
                        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
                        "AppleWebKit/537.36 (KHTML, like Gecko) "
                        "Chrome/125.0.0.0 Safari/537.36"
                    ),
                    "Accept-Language": "en-IN,en;q=0.9",
                },
            )
        return self._http_client

    async def close(self):
        if self._http_client and not self._http_client.is_closed:
            await self._http_client.aclose()

    async def rate_limit(self):
        """Sleep a random interval between requests."""
        delay = random.uniform(self.min_delay, self.max_delay)
        await asyncio.sleep(delay)

    async def fetch_with_retry(self, url: str, **kwargs) -> httpx.Response:
        """HTTP GET with exponential backoff retry."""
        client = await self.get_http_client()
        last_exc: Exception | None = None

        for attempt in range(1, self.max_retries + 1):
            try:
                await self.rate_limit()
                response = await client.get(url, **kwargs)
                response.raise_for_status()
                return response
            except (httpx.HTTPStatusError, httpx.RequestError) as exc:
                last_exc = exc
                wait = 2**attempt + random.uniform(0, 1)
                logger.warning(
                    "Scraper %s: attempt %d/%d failed for %s: %s. Retrying in %.1fs",
                    self.source,
                    attempt,
                    self.max_retries,
                    url,
                    exc,
                    wait,
                )
                await asyncio.sleep(wait)

        logger.error("Scraper %s: all %d attempts failed for %s", self.source, self.max_retries, url)
        raise last_exc  # type: ignore[misc]

    def normalize_company_name(self, name: str) -> str:
        return normalize_company(name)

    async def store_jobs(self, jobs: list[dict]) -> int:
        """Insert or update scraped jobs. Returns count of stored jobs.

        Checks for existing job by (company_normalized, lower(title), location)
        to match the database's dedup index. Updates if found, inserts if new.
        """
        if not jobs:
            return 0

        stored = 0
        for job in jobs:
            job["company_normalized"] = self.normalize_company_name(job.get("company_name", ""))
            job["source"] = self.source
            job["scraped_at"] = datetime.now(timezone.utc).isoformat()
            job.setdefault("is_active", True)
            job.setdefault("freshness_score", 100)

            try:
                title = job.get("title", "")
                company_norm = job["company_normalized"]
                location = job.get("location") or ""

                # Check for existing duplicate
                query = (
                    self.supabase.table("jobs")
                    .select("id")
                    .eq("company_normalized", company_norm)
                    .eq("is_active", True)
                )
                if location:
                    query = query.eq("location", location)
                else:
                    query = query.is_("location", "null")

                existing = query.execute()

                # Filter by case-insensitive title match in Python
                # (Supabase client doesn't support lower() in eq)
                match_id = None
                if existing.data:
                    for row in existing.data:
                        # Re-check title — fetch it
                        pass
                    # Simpler: just try to find by title ilike
                    exact = (
                        self.supabase.table("jobs")
                        .select("id")
                        .eq("company_normalized", company_norm)
                        .ilike("title", title)
                        .eq("is_active", True)
                    )
                    if location:
                        exact = exact.eq("location", location)
                    else:
                        exact = exact.is_("location", "null")
                    exact_result = exact.execute()
                    if exact_result.data:
                        match_id = exact_result.data[0]["id"]

                if match_id:
                    # Update existing job with fresh data
                    self.supabase.table("jobs").update({
                        "scraped_at": job["scraped_at"],
                        "freshness_score": 100,
                        "is_active": True,
                        "description": job.get("description") or "",
                        "skills_required": job.get("skills_required") or [],
                        "salary_min_lpa": job.get("salary_min_lpa"),
                        "salary_max_lpa": job.get("salary_max_lpa"),
                    }).eq("id", match_id).execute()
                else:
                    # Insert new job
                    self.supabase.table("jobs").insert(job).execute()

                stored += 1
            except Exception:
                logger.exception(
                    "Scraper %s: failed to store job: %s at %s",
                    self.source, job.get("title"), job.get("company_name"),
                )

        logger.info("Scraper %s: stored %d/%d jobs", self.source, stored, len(jobs))
        return stored

    @abstractmethod
    async def scrape(self, max_pages: int = 5) -> list[dict]:
        """Scrape job listings and return a list of normalized job dicts.

        Each dict must contain at minimum:
        - title: str
        - company_name: str
        - location: str | None
        - source_url: str
        """
        ...

    async def run(self, max_pages: int = 5) -> int:
        """Full scrape pipeline: fetch → normalize → store."""
        logger.info("Scraper %s: starting scrape (max_pages=%d)", self.source, max_pages)
        try:
            jobs = await self.scrape(max_pages=max_pages)
            count = await self.store_jobs(jobs)
            logger.info("Scraper %s: completed. %d jobs stored.", self.source, count)
            return count
        except Exception:
            logger.exception("Scraper %s: run failed", self.source)
            return 0
        finally:
            await self.close()
