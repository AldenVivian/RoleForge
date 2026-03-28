"""Greenhouse ATS job board scraper.

Greenhouse exposes public job board APIs for companies that use it.
No API key required — fully public endpoints.

Hundreds of top tech companies use Greenhouse (Stripe, Airbnb, Coinbase,
Notion, Figma, Razorpay, CRED, etc.).

API format: https://boards-api.greenhouse.io/v1/boards/{company}/jobs
"""

from __future__ import annotations

import logging
import re

from supabase import Client

from app.scrapers.base import BaseScraper

logger = logging.getLogger(__name__)

GREENHOUSE_API = "https://boards-api.greenhouse.io/v1/boards"

# Companies with India offices that use Greenhouse.
# board_token is the company slug in their Greenhouse URL.
COMPANIES = [
    {"board": "razorpay", "name": "Razorpay"},
    {"board": "caboratechnology", "name": "Cabora Technology"},
    {"board": "cred", "name": "CRED"},
    {"board": "meesho", "name": "Meesho"},
    {"board": "groww", "name": "Groww"},
    {"board": "zerodha", "name": "Zerodha"},
    {"board": "notion", "name": "Notion"},
    {"board": "figma", "name": "Figma"},
    {"board": "stripe", "name": "Stripe"},
    {"board": "coinbase", "name": "Coinbase"},
    {"board": "postman", "name": "Postman"},
    {"board": "browserstack", "name": "BrowserStack"},
    {"board": "chargebee", "name": "Chargebee"},
    {"board": "hasura", "name": "Hasura"},
    {"board": "freshworks", "name": "Freshworks"},
    {"board": "zoho", "name": "Zoho"},
    {"board": "druva", "name": "Druva"},
    {"board": "sprinklr", "name": "Sprinklr"},
    {"board": "thoughtspot", "name": "ThoughtSpot"},
    {"board": "zeta", "name": "Zeta"},
]


class GreenhouseScraper(BaseScraper):
    source = "greenhouse"
    base_url = "https://boards-api.greenhouse.io"
    min_delay = 0.3
    max_delay = 1.0

    def __init__(self, supabase: Client):
        super().__init__(supabase)

    def _is_india_job(self, job: dict) -> bool:
        """Check if a job is based in India or is remote-friendly."""
        location_name = (job.get("location", {}).get("name") or "").lower()

        india_markers = [
            "india", "bangalore", "bengaluru", "mumbai", "delhi",
            "hyderabad", "pune", "chennai", "gurgaon", "gurugram",
            "noida", "kolkata", "ahmedabad", "jaipur", "kochi",
            "thiruvananthapuram", "indore", "coimbatore", "remote",
        ]

        return any(marker in location_name for marker in india_markers)

    def _extract_skills(self, content: str) -> list[str]:
        """Extract skills from HTML job description."""
        text = re.sub(r"<[^>]+>", " ", content).lower()

        known_skills = [
            "python", "java", "javascript", "typescript", "react", "angular",
            "vue", "node.js", "django", "flask", "fastapi", "spring",
            "aws", "azure", "gcp", "docker", "kubernetes", "terraform",
            "git", "sql", "postgresql", "mongodb", "redis", "kafka",
            "graphql", "machine learning", "go", "golang", "rust", "c++",
            "c#", ".net", "kotlin", "swift", "flutter", "react native",
            "next.js", "tailwind", "linux", "agile",
        ]

        return [s for s in known_skills if s in text][:20]

    def _parse_experience(self, content: str) -> tuple[int | None, int | None]:
        """Extract experience from HTML description."""
        text = re.sub(r"<[^>]+>", " ", content).lower()
        match = re.search(r"(\d+)\s*[-–to]+\s*(\d+)\s*(?:\+?\s*)?year", text)
        if match:
            return int(match.group(1)), int(match.group(2))
        match = re.search(r"(\d+)\+?\s*year", text)
        if match:
            val = int(match.group(1))
            return val, val + 3
        return None, None

    def _parse_job(self, item: dict, company_name: str) -> dict | None:
        """Parse a single Greenhouse job."""
        try:
            title = (item.get("title") or "").strip()
            if not title:
                return None

            location = (item.get("location", {}).get("name") or "").strip() or None
            content = item.get("content") or ""
            description = re.sub(r"<[^>]+>", " ", content).strip()

            skills = self._extract_skills(content)
            exp_min, exp_max = self._parse_experience(content)

            is_remote = "remote" in (location or "").lower() or "remote" in title.lower()

            source_url = item.get("absolute_url") or ""
            source_job_id = str(item.get("id") or "")
            posted_at = item.get("updated_at") or item.get("created_at")

            return {
                "title": title,
                "company_name": company_name,
                "location": location,
                "is_remote": is_remote,
                "salary_min_lpa": None,  # Greenhouse rarely includes salary
                "salary_max_lpa": None,
                "description": description[:5000],
                "requirements": [],
                "skills_required": skills,
                "experience_min": exp_min,
                "experience_max": exp_max,
                "source_url": source_url,
                "source_job_id": source_job_id,
                "posted_at": posted_at,
            }
        except Exception:
            logger.exception("Failed to parse Greenhouse job")
            return None

    async def scrape(self, max_pages: int = 1) -> list[dict]:
        """Scrape jobs from Greenhouse boards for configured companies."""
        all_jobs: list[dict] = []
        seen_ids: set[str] = set()

        for company in COMPANIES:
            board = company["board"]
            name = company["name"]

            try:
                url = f"{GREENHOUSE_API}/{board}/jobs"
                client = await self.get_http_client()
                response = await client.get(url, params={"content": "true"})
                if response.status_code == 404:
                    logger.debug("Greenhouse: %s board not found, skipping", board)
                    continue
                response.raise_for_status()
                data = response.json()
                jobs = data.get("jobs") or []

                india_jobs = 0
                for item in jobs:
                    if not self._is_india_job(item):
                        continue

                    parsed = self._parse_job(item, name)
                    if not parsed:
                        continue

                    key = parsed["source_job_id"]
                    if key not in seen_ids:
                        seen_ids.add(key)
                        all_jobs.append(parsed)
                        india_jobs += 1

                logger.info(
                    "Greenhouse: %s — %d total jobs, %d India/remote, running total=%d",
                    name, len(jobs), india_jobs, len(all_jobs),
                )
                await self.rate_limit()
            except Exception:
                logger.exception("Greenhouse: failed for %s", name)

        logger.info("Greenhouse: scrape complete. %d India jobs found.", len(all_jobs))
        return all_jobs
