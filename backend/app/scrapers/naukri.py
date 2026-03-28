"""Naukri.com job scraper.

Naukri uses JS-rendered content, so we use Playwright for scraping.
Falls back to their search API endpoint when possible.
"""

from __future__ import annotations

import logging
import re
from datetime import datetime, timezone
from decimal import Decimal

from bs4 import BeautifulSoup
from supabase import Client

from app.scrapers.base import BaseScraper

logger = logging.getLogger(__name__)

# Naukri search API returns JSON for programmatic access.
NAUKRI_API_URL = "https://www.naukri.com/jobapi/v3/search"

# Common search queries for broad coverage of Indian tech jobs.
DEFAULT_QUERIES = [
    "software engineer",
    "frontend developer",
    "backend developer",
    "data scientist",
    "product manager",
    "devops engineer",
    "full stack developer",
    "machine learning engineer",
    "mobile developer",
    "qa engineer",
]


class NaukriScraper(BaseScraper):
    source = "naukri"
    base_url = "https://www.naukri.com"
    min_delay = 2.0
    max_delay = 4.0

    def __init__(self, supabase: Client):
        super().__init__(supabase)

    def _parse_salary(self, salary_str: str | None) -> tuple[Decimal | None, Decimal | None]:
        """Parse Naukri salary string like '10-15 Lacs PA' into (min_lpa, max_lpa)."""
        if not salary_str:
            return None, None

        salary_str = salary_str.lower().replace(",", "")

        # Pattern: "10-15 lacs" or "10 - 15 lacs pa"
        match = re.search(r"([\d.]+)\s*-\s*([\d.]+)\s*(?:lacs?|lakhs?|lpa)", salary_str)
        if match:
            return Decimal(match.group(1)), Decimal(match.group(2))

        # Single value: "15 lacs pa"
        match = re.search(r"([\d.]+)\s*(?:lacs?|lakhs?|lpa)", salary_str)
        if match:
            val = Decimal(match.group(1))
            return val, val

        return None, None

    def _parse_experience(self, exp_str: str | None) -> tuple[int | None, int | None]:
        """Parse experience string like '3-5 Yrs' into (min, max)."""
        if not exp_str:
            return None, None

        match = re.search(r"(\d+)\s*-\s*(\d+)", exp_str)
        if match:
            return int(match.group(1)), int(match.group(2))

        match = re.search(r"(\d+)", exp_str)
        if match:
            val = int(match.group(1))
            return val, val

        return None, None

    def _parse_job_from_api(self, item: dict) -> dict | None:
        """Parse a single job item from Naukri API response."""
        try:
            title = item.get("title", "").strip()
            company = item.get("companyName", "").strip()
            if not title or not company:
                return None

            salary_min, salary_max = self._parse_salary(item.get("placeholders", [{}])[1].get("label") if len(item.get("placeholders", [])) > 1 else None)
            exp_min, exp_max = self._parse_experience(item.get("placeholders", [{}])[0].get("label") if item.get("placeholders") else None)

            locations = item.get("cityName", "") or item.get("ambitionBoxData", {}).get("Location", "")

            skills = [tag.get("value", "") for tag in item.get("tagsAndSkills", "").split(",") if tag.strip()] if isinstance(item.get("tagsAndSkills"), str) else []

            job_id = item.get("jobId", "")
            source_url = f"https://www.naukri.com/job-listings-{job_id}" if job_id else item.get("jdURL", "")

            posted_at = None
            if item.get("createdDate"):
                try:
                    posted_at = datetime.fromtimestamp(
                        item["createdDate"] / 1000, tz=timezone.utc
                    ).isoformat()
                except (ValueError, TypeError):
                    pass

            return {
                "title": title,
                "company_name": company,
                "location": locations,
                "is_remote": "remote" in (locations or "").lower() or "work from home" in (item.get("title", "") + item.get("description", "")).lower(),
                "salary_min_lpa": float(salary_min) if salary_min else None,
                "salary_max_lpa": float(salary_max) if salary_max else None,
                "description": item.get("jobDescription", ""),
                "requirements": [],
                "skills_required": [s.strip() for s in skills if s.strip()][:20],
                "experience_min": exp_min,
                "experience_max": exp_max,
                "source_url": source_url,
                "source_job_id": str(job_id) if job_id else None,
                "posted_at": posted_at,
            }
        except Exception:
            logger.exception("Failed to parse Naukri job item")
            return None

    async def _scrape_api(self, query: str, page: int = 1) -> list[dict]:
        """Scrape jobs from Naukri search API."""
        params = {
            "noOfResults": 20,
            "urlType": "search_by_keyword",
            "searchType": "adv",
            "keyword": query,
            "pageNo": page,
            "sort": "f",  # sort by freshness
            "experience": "",
            "salary": "",
            "location": "",
            "src": "jobsearchDesk",
            "latLong": "",
        }

        try:
            response = await self.fetch_with_retry(
                NAUKRI_API_URL,
                params=params,
                headers={
                    "appid": "109",
                    "systemid": "Jeeves",
                    "Content-Type": "application/json",
                },
            )
            data = response.json()
            job_results = data.get("jobDetails", [])

            jobs = []
            for item in job_results:
                parsed = self._parse_job_from_api(item)
                if parsed:
                    jobs.append(parsed)

            return jobs
        except Exception:
            logger.exception("Naukri API scrape failed for query=%s page=%d", query, page)
            return []

    async def scrape(self, max_pages: int = 5) -> list[dict]:
        """Scrape jobs from Naukri across multiple queries and pages."""
        all_jobs: list[dict] = []
        seen_ids: set[str] = set()

        for query in DEFAULT_QUERIES:
            for page in range(1, max_pages + 1):
                jobs = await self._scrape_api(query, page=page)
                if not jobs:
                    break

                for job in jobs:
                    job_key = job.get("source_job_id") or f"{job['title']}_{job['company_name']}"
                    if job_key not in seen_ids:
                        seen_ids.add(job_key)
                        all_jobs.append(job)

                logger.info(
                    "Naukri: query=%s page=%d fetched=%d total=%d",
                    query, page, len(jobs), len(all_jobs),
                )

        logger.info("Naukri: scrape complete. %d unique jobs found.", len(all_jobs))
        return all_jobs
