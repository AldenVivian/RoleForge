"""Adzuna job scraper.

Adzuna is a job aggregator with a free API tier.
Good India coverage — aggregates from multiple local job boards.

Sign up at: https://developer.adzuna.com/
Free tier: 250 requests/day.
"""

from __future__ import annotations

import logging
import re
from decimal import Decimal

from supabase import Client

from app.scrapers.base import BaseScraper
from app.config import settings

logger = logging.getLogger(__name__)

ADZUNA_API_URL = "https://api.adzuna.com/v1/api/jobs/in/search"

DEFAULT_QUERIES = [
    "software engineer",
    "frontend developer",
    "backend developer",
    "data scientist",
    "product manager",
    "devops engineer",
    "full stack developer",
    "machine learning",
    "react developer",
    "python developer",
]


class AdzunaScraper(BaseScraper):
    source = "adzuna"
    base_url = "https://api.adzuna.com"
    min_delay = 0.5
    max_delay = 1.5

    def __init__(self, supabase: Client):
        super().__init__(supabase)

    def _salary_to_lpa(self, annual_inr: float | None) -> float | None:
        """Convert annual INR salary to LPA."""
        if not annual_inr or annual_inr <= 0:
            return None
        lpa = annual_inr / 100000
        # Sanity check: reasonable range for Indian jobs (0.5 - 200 LPA)
        if lpa < 0.5 or lpa > 200:
            return None
        return round(lpa, 2)

    def _extract_skills(self, description: str) -> list[str]:
        """Extract tech skills from description."""
        desc_lower = description.lower()

        known_skills = [
            "python", "java", "javascript", "typescript", "react", "angular",
            "vue", "node.js", "nodejs", "express", "django", "flask", "fastapi",
            "spring", "spring boot", "aws", "azure", "gcp", "docker", "kubernetes",
            "terraform", "jenkins", "git", "sql", "postgresql", "mysql",
            "mongodb", "redis", "elasticsearch", "kafka", "graphql",
            "rest api", "microservices", "machine learning", "deep learning",
            "tensorflow", "pytorch", "pandas", "go", "golang", "rust", "c++",
            "c#", ".net", "swift", "kotlin", "flutter", "react native",
            "html", "css", "tailwind", "next.js", "linux", "agile", "scrum",
        ]

        return [s for s in known_skills if s in desc_lower][:20]

    def _parse_experience(self, description: str) -> tuple[int | None, int | None]:
        """Extract experience from description."""
        desc_lower = description.lower()

        match = re.search(r"(\d+)\s*[-–to]+\s*(\d+)\s*(?:\+?\s*)?year", desc_lower)
        if match:
            return int(match.group(1)), int(match.group(2))

        match = re.search(r"(\d+)\+?\s*year", desc_lower)
        if match:
            val = int(match.group(1))
            return val, val + 3

        return None, None

    def _parse_job(self, item: dict) -> dict | None:
        """Parse a single Adzuna job result."""
        try:
            title = (item.get("title") or "").strip()
            company = (item.get("company", {}).get("display_name") or "").strip()
            if not title or not company:
                return None

            # Clean HTML from title
            title = re.sub(r"<[^>]+>", "", title).strip()

            location = (item.get("location", {}).get("display_name") or "").strip() or None
            description = (item.get("description") or "").strip()
            # Clean HTML from description
            description = re.sub(r"<[^>]+>", "", description).strip()

            salary_min = self._salary_to_lpa(item.get("salary_min"))
            salary_max = self._salary_to_lpa(item.get("salary_max"))

            is_remote = "remote" in (title + " " + (location or "") + " " + description).lower()

            skills = self._extract_skills(description)
            exp_min, exp_max = self._parse_experience(description)

            source_url = item.get("redirect_url") or ""
            source_job_id = item.get("id") or ""
            posted_at = item.get("created") or None

            return {
                "title": title,
                "company_name": company,
                "location": location,
                "is_remote": is_remote,
                "salary_min_lpa": salary_min,
                "salary_max_lpa": salary_max,
                "description": description[:5000],
                "requirements": [],
                "skills_required": skills,
                "experience_min": exp_min,
                "experience_max": exp_max,
                "source_url": source_url,
                "source_job_id": str(source_job_id) if source_job_id else None,
                "posted_at": posted_at,
            }
        except Exception:
            logger.exception("Failed to parse Adzuna job item")
            return None

    async def scrape(self, max_pages: int = 3) -> list[dict]:
        """Scrape jobs from Adzuna India API."""
        app_id = getattr(settings, "ADZUNA_APP_ID", "")
        app_key = getattr(settings, "ADZUNA_APP_KEY", "")
        if not app_id or not app_key:
            logger.warning("Adzuna: ADZUNA_APP_ID or ADZUNA_APP_KEY not set, skipping")
            return []

        all_jobs: list[dict] = []
        seen_ids: set[str] = set()

        for query in DEFAULT_QUERIES:
            for page in range(1, max_pages + 1):
                try:
                    url = f"{ADZUNA_API_URL}/{page}"
                    response = await self.fetch_with_retry(
                        url,
                        params={
                            "app_id": app_id,
                            "app_key": app_key,
                            "what": query,
                            "content-type": "application/json",
                            "results_per_page": 20,
                            "max_days_old": 7,
                            "sort_by": "date",
                        },
                    )
                    data = response.json()
                    results = data.get("results") or []

                    if not results:
                        break

                    for item in results:
                        parsed = self._parse_job(item)
                        if not parsed:
                            continue
                        key = parsed.get("source_job_id") or f"{parsed['title']}_{parsed['company_name']}"
                        if key not in seen_ids:
                            seen_ids.add(key)
                            all_jobs.append(parsed)

                    logger.info(
                        "Adzuna: query=%s page=%d fetched=%d total=%d",
                        query, page, len(results), len(all_jobs),
                    )
                except Exception:
                    logger.exception("Adzuna: failed for query=%s page=%d", query, page)
                    break

        logger.info("Adzuna: scrape complete. %d unique jobs found.", len(all_jobs))
        return all_jobs
