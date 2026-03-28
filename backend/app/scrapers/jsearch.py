"""JSearch (RapidAPI) job scraper.

JSearch aggregates jobs from LinkedIn, Indeed, Glassdoor, and other sources.
Provides structured JSON responses — no HTML parsing needed.

Free tier: 500 requests/month.
Sign up at: https://rapidapi.com/letscrape-6bRBa3QguO5/api/jsearch
"""

from __future__ import annotations

import logging
import re
from datetime import datetime, timezone
from decimal import Decimal

from supabase import Client

from app.scrapers.base import BaseScraper
from app.config import settings

logger = logging.getLogger(__name__)

JSEARCH_URL = "https://jsearch.p.rapidapi.com/search"

# India-focused tech queries.
DEFAULT_QUERIES = [
    "software engineer India",
    "frontend developer India",
    "backend developer India",
    "data scientist India",
    "product manager India",
    "devops engineer India",
    "full stack developer India",
    "machine learning engineer India",
    "react developer India",
    "python developer India",
]


class JSearchScraper(BaseScraper):
    source = "jsearch"
    base_url = "https://jsearch.p.rapidapi.com"
    min_delay = 1.0
    max_delay = 2.0

    def __init__(self, supabase: Client):
        super().__init__(supabase)

    def _parse_salary(self, item: dict) -> tuple[float | None, float | None]:
        """Extract salary from JSearch item and convert to LPA."""
        min_sal = item.get("job_min_salary")
        max_sal = item.get("job_max_salary")
        period = (item.get("job_salary_period") or "").lower()
        currency = (item.get("job_salary_currency") or "").upper()

        if not min_sal and not max_sal:
            # Try parsing from description/title
            return self._parse_salary_from_text(
                item.get("job_description", "") + " " + item.get("job_title", "")
            )

        # Convert to LPA based on period and currency
        if currency == "INR" or currency == "":
            if period == "yearly" or period == "year":
                # Already annual, convert to LPA
                min_lpa = float(min_sal) / 100000 if min_sal else None
                max_lpa = float(max_sal) / 100000 if max_sal else None
            elif period == "monthly" or period == "month":
                min_lpa = float(min_sal) * 12 / 100000 if min_sal else None
                max_lpa = float(max_sal) * 12 / 100000 if max_sal else None
            else:
                min_lpa = float(min_sal) / 100000 if min_sal else None
                max_lpa = float(max_sal) / 100000 if max_sal else None
        elif currency == "USD":
            # Rough USD to INR conversion (1 USD ≈ 84 INR as of 2026)
            rate = 84
            if period == "yearly" or period == "year":
                min_lpa = float(min_sal) * rate / 100000 if min_sal else None
                max_lpa = float(max_sal) * rate / 100000 if max_sal else None
            else:
                min_lpa = float(min_sal) * rate / 100000 if min_sal else None
                max_lpa = float(max_sal) * rate / 100000 if max_sal else None
        else:
            return None, None

        return min_lpa, max_lpa

    def _parse_salary_from_text(self, text: str) -> tuple[float | None, float | None]:
        """Extract salary from description text (LPA/Lakhs format)."""
        text = text.lower()

        # "10-15 lpa" or "10 - 15 lakhs"
        match = re.search(r"([\d.]+)\s*[-–to]+\s*([\d.]+)\s*(?:lpa|lakhs?|lacs?)", text)
        if match:
            return float(match.group(1)), float(match.group(2))

        # Single value: "15 lpa"
        match = re.search(r"([\d.]+)\s*(?:lpa|lakhs?|lacs?)", text)
        if match:
            val = float(match.group(1))
            return val, val

        return None, None

    def _parse_job(self, item: dict) -> dict | None:
        """Parse a single JSearch job result."""
        try:
            title = (item.get("job_title") or "").strip()
            company = (item.get("employer_name") or "").strip()
            if not title or not company:
                return None

            city = item.get("job_city") or ""
            state = item.get("job_state") or ""
            country = item.get("job_country") or ""
            location = ", ".join(filter(None, [city, state])) or country or None

            is_remote = item.get("job_is_remote", False)
            salary_min, salary_max = self._parse_salary(item)

            description = item.get("job_description") or ""

            # Extract skills from highlights
            qualifications = item.get("job_highlights", {}).get("Qualifications") or []
            responsibilities = item.get("job_highlights", {}).get("Responsibilities") or []

            # Common tech skills to extract from qualifications
            skills = self._extract_skills(qualifications + [description])

            # Experience range from qualifications text
            exp_min, exp_max = self._parse_experience(qualifications + [description])

            posted_at = None
            if item.get("job_posted_at_datetime_utc"):
                posted_at = item["job_posted_at_datetime_utc"]

            source_url = item.get("job_apply_link") or item.get("job_google_link") or ""
            source_job_id = item.get("job_id") or ""

            return {
                "title": title,
                "company_name": company,
                "location": location,
                "is_remote": is_remote,
                "salary_min_lpa": salary_min,
                "salary_max_lpa": salary_max,
                "description": description[:5000],  # Cap at 5K chars
                "requirements": qualifications[:10],
                "skills_required": skills[:20],
                "experience_min": exp_min,
                "experience_max": exp_max,
                "source_url": source_url,
                "source_job_id": str(source_job_id) if source_job_id else None,
                "posted_at": posted_at,
            }
        except Exception:
            logger.exception("Failed to parse JSearch job item")
            return None

    def _extract_skills(self, texts: list[str]) -> list[str]:
        """Extract tech skills from text blocks."""
        combined = " ".join(texts).lower()

        known_skills = [
            "python", "java", "javascript", "typescript", "react", "angular",
            "vue", "node.js", "nodejs", "express", "django", "flask", "fastapi",
            "spring", "spring boot", "aws", "azure", "gcp", "docker", "kubernetes",
            "k8s", "terraform", "jenkins", "ci/cd", "git", "sql", "postgresql",
            "mongodb", "redis", "elasticsearch", "kafka", "rabbitmq", "graphql",
            "rest api", "microservices", "machine learning", "deep learning",
            "tensorflow", "pytorch", "pandas", "numpy", "scikit-learn",
            "tableau", "power bi", "excel", "go", "golang", "rust", "c++",
            "c#", ".net", "swift", "kotlin", "flutter", "react native",
            "html", "css", "tailwind", "sass", "webpack", "next.js", "nextjs",
            "linux", "agile", "scrum", "jira", "figma", "product management",
        ]

        found = []
        for skill in known_skills:
            if skill in combined and skill not in found:
                found.append(skill)

        return found

    def _parse_experience(self, texts: list[str]) -> tuple[int | None, int | None]:
        """Extract experience requirements from text."""
        combined = " ".join(texts).lower()

        # "3-5 years" / "3+ years" / "minimum 2 years"
        match = re.search(r"(\d+)\s*[-–to]+\s*(\d+)\s*(?:\+?\s*)?year", combined)
        if match:
            return int(match.group(1)), int(match.group(2))

        match = re.search(r"(\d+)\+?\s*year", combined)
        if match:
            val = int(match.group(1))
            return val, val + 3

        return None, None

    async def scrape(self, max_pages: int = 2) -> list[dict]:
        """Scrape jobs from JSearch API."""
        api_key = getattr(settings, "RAPIDAPI_KEY", "")
        if not api_key:
            logger.warning("JSearch: RAPIDAPI_KEY not set, skipping")
            return []

        all_jobs: list[dict] = []
        seen_ids: set[str] = set()

        headers = {
            "X-RapidAPI-Key": api_key,
            "X-RapidAPI-Host": "jsearch.p.rapidapi.com",
        }

        for query in DEFAULT_QUERIES:
            for page in range(1, max_pages + 1):
                try:
                    response = await self.fetch_with_retry(
                        JSEARCH_URL,
                        params={
                            "query": query,
                            "page": str(page),
                            "num_pages": "1",
                            "date_posted": "week",
                        },
                        headers=headers,
                    )
                    data = response.json()
                    results = data.get("data") or []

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
                        "JSearch: query=%s page=%d fetched=%d total=%d",
                        query, page, len(results), len(all_jobs),
                    )
                except Exception:
                    logger.exception("JSearch: failed for query=%s page=%d", query, page)
                    break

        logger.info("JSearch: scrape complete. %d unique jobs found.", len(all_jobs))
        return all_jobs
