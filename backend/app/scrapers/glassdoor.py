"""Glassdoor company scraper for reviews, ratings, interview experiences, and salary data."""

from __future__ import annotations

import asyncio
import logging
import random
from datetime import datetime, timezone

import httpx
from bs4 import BeautifulSoup
from supabase import Client

from app.services.company_normalizer import normalize as normalize_company

logger = logging.getLogger(__name__)


class GlassdoorScraper:
    """Scrapes Glassdoor for company insights.

    Extracts: overall rating, pros, cons, interview experiences, salary data.
    Stores results in the companies table.
    """

    base_url = "https://www.glassdoor.co.in"
    min_delay: float = 3.0
    max_delay: float = 6.0
    max_retries: int = 3
    timeout: float = 30.0

    def __init__(self, supabase: Client) -> None:
        self.supabase = supabase
        self._http_client: httpx.AsyncClient | None = None

    async def _get_client(self) -> httpx.AsyncClient:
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
                    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
                },
            )
        return self._http_client

    async def close(self) -> None:
        if self._http_client and not self._http_client.is_closed:
            await self._http_client.aclose()

    async def _rate_limit(self) -> None:
        delay = random.uniform(self.min_delay, self.max_delay)
        await asyncio.sleep(delay)

    async def _fetch(self, url: str) -> httpx.Response:
        client = await self._get_client()
        last_exc: Exception | None = None

        for attempt in range(1, self.max_retries + 1):
            try:
                await self._rate_limit()
                response = await client.get(url)
                response.raise_for_status()
                return response
            except (httpx.HTTPStatusError, httpx.RequestError) as exc:
                last_exc = exc
                wait = 2**attempt + random.uniform(0, 1)
                logger.warning(
                    "GlassdoorScraper: attempt %d/%d failed for %s: %s",
                    attempt, self.max_retries, url, exc,
                )
                await asyncio.sleep(wait)

        logger.error("GlassdoorScraper: all attempts failed for %s", url)
        raise last_exc  # type: ignore[misc]

    async def scrape_company(self, company_name: str) -> dict | None:
        """Scrape Glassdoor for company insights.

        Returns a dict with keys matching the companies table columns,
        or None if the company cannot be found.
        """
        normalized = normalize_company(company_name)

        try:
            search_url = f"{self.base_url}/Search/results.htm?keyword={company_name.replace(' ', '+')}"
            response = await self._fetch(search_url)
            soup = BeautifulSoup(response.text, "html.parser")

            # Extract company overview page URL from search results
            company_link = soup.select_one('a[data-test="cell-Reviews-url"]')
            if not company_link:
                logger.info("GlassdoorScraper: no results for %s", company_name)
                return None

            company_url = company_link.get("href", "")
            if company_url and not company_url.startswith("http"):
                company_url = f"{self.base_url}{company_url}"

            # Fetch company overview page
            overview_response = await self._fetch(company_url)
            overview_soup = BeautifulSoup(overview_response.text, "html.parser")

            # Extract rating
            rating_el = overview_soup.select_one('[data-test="rating-headline"]')
            rating = None
            if rating_el:
                try:
                    rating = float(rating_el.get_text(strip=True))
                except ValueError:
                    pass

            # Extract pros/cons from reviews
            pros: list[str] = []
            cons: list[str] = []
            for pro_el in overview_soup.select('[data-test="pros"]')[:5]:
                text = pro_el.get_text(strip=True)
                if text:
                    pros.append(text)
            for con_el in overview_soup.select('[data-test="cons"]')[:5]:
                text = con_el.get_text(strip=True)
                if text:
                    cons.append(text)

            # Extract employee count / industry from overview
            industry = None
            employee_count_range = None
            for info_el in overview_soup.select('[data-test="employer-size"]'):
                employee_count_range = info_el.get_text(strip=True)
            for info_el in overview_soup.select('[data-test="employer-industry"]'):
                industry = info_el.get_text(strip=True)

            return {
                "name": company_name,
                "name_normalized": normalized,
                "slug": normalized.replace(" ", "-"),
                "glassdoor_rating": rating,
                "glassdoor_url": company_url,
                "pros": pros,
                "cons": cons,
                "interview_experiences": [],  # Populated by scrape_interviews
                "salary_insights": [],  # Populated by scrape_salaries
                "industry": industry,
                "employee_count_range": employee_count_range,
                "last_scraped_at": datetime.now(timezone.utc).isoformat(),
            }
        except Exception:
            logger.exception("GlassdoorScraper: failed to scrape %s", company_name)
            return None

    async def scrape_interviews(self, company_name: str, glassdoor_url: str) -> list[dict]:
        """Scrape interview experiences for a company."""
        interviews: list[dict] = []

        try:
            interview_url = glassdoor_url.replace("Reviews", "Interview")
            response = await self._fetch(interview_url)
            soup = BeautifulSoup(response.text, "html.parser")

            for review_el in soup.select('[data-test="interview-review"]')[:10]:
                role_el = review_el.select_one('[data-test="interview-title"]')
                difficulty_el = review_el.select_one('[data-test="interview-difficulty"]')
                questions_els = review_el.select('[data-test="interview-question"]')
                experience_el = review_el.select_one('[data-test="interview-experience"]')
                outcome_el = review_el.select_one('[data-test="interview-outcome"]')

                interviews.append({
                    "role": role_el.get_text(strip=True) if role_el else "Unknown",
                    "difficulty": difficulty_el.get_text(strip=True) if difficulty_el else "",
                    "questions": [q.get_text(strip=True) for q in questions_els if q.get_text(strip=True)],
                    "experience": experience_el.get_text(strip=True) if experience_el else "",
                    "outcome": outcome_el.get_text(strip=True) if outcome_el else None,
                })
        except Exception:
            logger.exception("GlassdoorScraper: failed to scrape interviews for %s", company_name)

        return interviews

    async def store_company(self, data: dict) -> None:
        """Upsert company data into the database."""
        try:
            self.supabase.table("companies").upsert(
                data,
                on_conflict="name_normalized",
            ).execute()
            logger.info("GlassdoorScraper: stored company %s", data.get("name"))
        except Exception:
            logger.exception("GlassdoorScraper: failed to store %s", data.get("name"))

    async def run(self, company_names: list[str]) -> int:
        """Scrape and store insights for a list of companies."""
        logger.info("GlassdoorScraper: starting scrape for %d companies", len(company_names))
        stored = 0

        try:
            for name in company_names:
                data = await self.scrape_company(name)
                if data:
                    # Also scrape interviews if we got a Glassdoor URL
                    if data.get("glassdoor_url"):
                        interviews = await self.scrape_interviews(name, data["glassdoor_url"])
                        data["interview_experiences"] = interviews

                    await self.store_company(data)
                    stored += 1
        finally:
            await self.close()

        logger.info("GlassdoorScraper: completed. %d/%d companies stored.", stored, len(company_names))
        return stored
