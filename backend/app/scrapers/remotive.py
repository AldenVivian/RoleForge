"""Remotive job scraper.

Remotive provides a free, public API for remote tech jobs.
No API key required. Great for remote/hybrid listings.

API docs: https://remotive.com/api/remote-jobs
"""

from __future__ import annotations

import logging
import re

from supabase import Client

from app.scrapers.base import BaseScraper

logger = logging.getLogger(__name__)

REMOTIVE_URL = "https://remotive.com/api/remote-jobs"

# Categories relevant to tech jobs.
CATEGORIES = [
    "software-dev",
    "data",
    "devops",
    "product",
    "design",
    "qa",
]


class RemotiveScraper(BaseScraper):
    source = "remotive"
    base_url = "https://remotive.com"
    min_delay = 0.5
    max_delay = 1.0

    def __init__(self, supabase: Client):
        super().__init__(supabase)

    def _extract_skills(self, tags: list[str], description: str) -> list[str]:
        """Extract skills from tags and description."""
        skills = [t.strip().lower() for t in tags if t.strip()]

        desc_lower = description.lower()
        known_skills = [
            "python", "java", "javascript", "typescript", "react", "angular",
            "vue", "node.js", "django", "flask", "fastapi", "spring",
            "aws", "azure", "gcp", "docker", "kubernetes", "terraform",
            "git", "sql", "postgresql", "mongodb", "redis", "kafka",
            "graphql", "machine learning", "tensorflow", "pytorch",
            "go", "golang", "rust", "c++", "c#", ".net", "kotlin",
            "flutter", "react native", "next.js", "tailwind", "linux",
        ]

        for skill in known_skills:
            if skill in desc_lower and skill not in skills:
                skills.append(skill)

        return skills[:20]

    def _parse_salary_text(self, salary_text: str) -> tuple[float | None, float | None]:
        """Parse salary text — Remotive uses USD ranges."""
        if not salary_text:
            return None, None

        text = salary_text.lower().replace(",", "").replace("$", "")

        # "50000 - 80000" or "50k - 80k"
        match = re.search(r"(\d+)k?\s*[-–to]+\s*(\d+)k?", text)
        if match:
            min_val = int(match.group(1))
            max_val = int(match.group(2))
            # Adjust if in thousands (k format)
            if min_val < 1000:
                min_val *= 1000
            if max_val < 1000:
                max_val *= 1000
            # USD to INR LPA (1 USD ≈ 84 INR)
            rate = 84
            return round(min_val * rate / 100000, 2), round(max_val * rate / 100000, 2)

        return None, None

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
        """Parse a single Remotive job."""
        try:
            title = (item.get("title") or "").strip()
            company = (item.get("company_name") or "").strip()
            if not title or not company:
                return None

            # Clean HTML from description
            description = re.sub(r"<[^>]+>", "", item.get("description") or "").strip()

            location = item.get("candidate_required_location") or "Remote"
            tags = item.get("tags") or []
            skills = self._extract_skills(tags, description)
            salary_min, salary_max = self._parse_salary_text(item.get("salary") or "")
            exp_min, exp_max = self._parse_experience(description)

            return {
                "title": title,
                "company_name": company,
                "location": location,
                "is_remote": True,  # Remotive is all remote jobs
                "salary_min_lpa": salary_min,
                "salary_max_lpa": salary_max,
                "description": description[:5000],
                "requirements": [],
                "skills_required": skills,
                "experience_min": exp_min,
                "experience_max": exp_max,
                "source_url": item.get("url") or "",
                "source_job_id": str(item.get("id") or ""),
                "posted_at": item.get("publication_date"),
            }
        except Exception:
            logger.exception("Failed to parse Remotive job")
            return None

    async def scrape(self, max_pages: int = 1) -> list[dict]:
        """Scrape remote tech jobs from Remotive API."""
        all_jobs: list[dict] = []
        seen_ids: set[str] = set()

        for category in CATEGORIES:
            try:
                response = await self.fetch_with_retry(
                    REMOTIVE_URL,
                    params={"category": category, "limit": 50},
                )
                data = response.json()
                jobs = data.get("jobs") or []

                for item in jobs:
                    parsed = self._parse_job(item)
                    if not parsed:
                        continue
                    key = parsed.get("source_job_id") or f"{parsed['title']}_{parsed['company_name']}"
                    if key not in seen_ids:
                        seen_ids.add(key)
                        all_jobs.append(parsed)

                logger.info(
                    "Remotive: category=%s fetched=%d total=%d",
                    category, len(jobs), len(all_jobs),
                )
            except Exception:
                logger.exception("Remotive: failed for category=%s", category)

        logger.info("Remotive: scrape complete. %d unique jobs found.", len(all_jobs))
        return all_jobs
