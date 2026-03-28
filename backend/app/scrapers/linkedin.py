"""LinkedIn India jobs scraper.

Uses LinkedIn's public job search pages. Rate-limited and respectful.
"""

from __future__ import annotations

import logging
import re
from datetime import datetime, timezone, timedelta
from decimal import Decimal

from bs4 import BeautifulSoup
from supabase import Client

from app.scrapers.base import BaseScraper

logger = logging.getLogger(__name__)

LINKEDIN_JOBS_URL = "https://www.linkedin.com/jobs-guest/jobs/api/seeMoreJobPostings/search"

# LinkedIn geoId for India.
INDIA_GEO_ID = "102713980"

DEFAULT_KEYWORDS = [
    "software engineer",
    "frontend developer",
    "backend developer",
    "data scientist",
    "product manager",
    "devops engineer",
    "full stack developer",
    "machine learning",
]


class LinkedInScraper(BaseScraper):
    source = "linkedin"
    base_url = "https://www.linkedin.com"
    min_delay = 3.0
    max_delay = 6.0

    def __init__(self, supabase: Client):
        super().__init__(supabase)

    def _parse_salary(self, salary_text: str | None) -> tuple[Decimal | None, Decimal | None]:
        """Parse LinkedIn salary text. LinkedIn India often doesn't show salary."""
        if not salary_text:
            return None, None

        salary_text = salary_text.lower().replace(",", "").replace("₹", "")

        # LPA format.
        match = re.search(r"([\d.]+)\s*-\s*([\d.]+)\s*(?:lpa|lakhs?|lacs?)", salary_text)
        if match:
            return Decimal(match.group(1)), Decimal(match.group(2))

        # Per annum in lakhs: "10,00,000 - 15,00,000"
        match = re.search(r"(\d+)(?:\d{2})(?:\d{3})\s*-\s*(\d+)(?:\d{2})(?:\d{3})", salary_text)
        if match:
            min_val = Decimal(match.group(1)) / 100000
            max_val = Decimal(match.group(2)) / 100000
            return min_val, max_val

        return None, None

    def _parse_posted_time(self, time_text: str | None) -> str | None:
        """Convert relative time like '2 days ago' to ISO timestamp."""
        if not time_text:
            return None

        time_text = time_text.lower().strip()
        now = datetime.now(timezone.utc)

        match = re.search(r"(\d+)\s*(hour|day|week|month)", time_text)
        if match:
            value = int(match.group(1))
            unit = match.group(2)
            delta_map = {
                "hour": timedelta(hours=value),
                "day": timedelta(days=value),
                "week": timedelta(weeks=value),
                "month": timedelta(days=value * 30),
            }
            return (now - delta_map.get(unit, timedelta())).isoformat()

        return None

    def _parse_job_card(self, card: BeautifulSoup) -> dict | None:
        """Parse a single job card from LinkedIn search results HTML."""
        try:
            title_el = card.select_one(".base-search-card__title")
            company_el = card.select_one(".base-search-card__subtitle a")
            location_el = card.select_one(".job-search-card__location")
            link_el = card.select_one("a.base-card__full-link, a.base-search-card__full-link")
            time_el = card.select_one("time")
            salary_el = card.select_one(".job-search-card__salary-info")

            title = title_el.get_text(strip=True) if title_el else ""
            company = company_el.get_text(strip=True) if company_el else ""

            if not title or not company:
                return None

            source_url = ""
            if link_el and link_el.get("href"):
                source_url = link_el["href"].split("?")[0]

            location = location_el.get_text(strip=True) if location_el else None
            posted_at = self._parse_posted_time(time_el.get("datetime") if time_el else None) or self._parse_posted_time(time_el.get_text(strip=True) if time_el else None)
            salary_min, salary_max = self._parse_salary(salary_el.get_text(strip=True) if salary_el else None)

            # Extract LinkedIn job ID from URL.
            source_job_id = None
            if source_url:
                id_match = re.search(r"-(\d+)\??", source_url)
                if id_match:
                    source_job_id = id_match.group(1)

            return {
                "title": title,
                "company_name": company,
                "location": location,
                "is_remote": "remote" in (location or "").lower(),
                "salary_min_lpa": float(salary_min) if salary_min else None,
                "salary_max_lpa": float(salary_max) if salary_max else None,
                "description": "",
                "requirements": [],
                "skills_required": [],
                "experience_min": None,
                "experience_max": None,
                "source_url": source_url,
                "source_job_id": source_job_id,
                "posted_at": posted_at,
            }
        except Exception:
            logger.exception("Failed to parse LinkedIn job card")
            return None

    async def _scrape_page(self, keyword: str, start: int = 0) -> list[dict]:
        """Scrape a single page of LinkedIn job search results."""
        params = {
            "keywords": keyword,
            "location": "India",
            "geoId": INDIA_GEO_ID,
            "start": start,
            "sortBy": "DD",  # date descending
        }

        try:
            response = await self.fetch_with_retry(LINKEDIN_JOBS_URL, params=params)
            soup = BeautifulSoup(response.text, "lxml")
            cards = soup.select("li")

            jobs = []
            for card in cards:
                parsed = self._parse_job_card(card)
                if parsed:
                    jobs.append(parsed)

            return jobs
        except Exception:
            logger.exception("LinkedIn scrape failed for keyword=%s start=%d", keyword, start)
            return []

    async def scrape(self, max_pages: int = 5) -> list[dict]:
        """Scrape jobs from LinkedIn across keywords and pages."""
        all_jobs: list[dict] = []
        seen_ids: set[str] = set()
        page_size = 25

        for keyword in DEFAULT_KEYWORDS:
            for page in range(max_pages):
                start = page * page_size
                jobs = await self._scrape_page(keyword, start=start)
                if not jobs:
                    break

                for job in jobs:
                    job_key = job.get("source_job_id") or f"{job['title']}_{job['company_name']}"
                    if job_key not in seen_ids:
                        seen_ids.add(job_key)
                        all_jobs.append(job)

                logger.info(
                    "LinkedIn: keyword=%s page=%d fetched=%d total=%d",
                    keyword, page + 1, len(jobs), len(all_jobs),
                )

        logger.info("LinkedIn: scrape complete. %d unique jobs found.", len(all_jobs))
        return all_jobs
