"""Fishbowl company scraper for discussion threads and company insights."""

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


class FishbowlScraper:
    """Scrapes Fishbowl for company discussion threads and insights.

    Extracts supplementary company data (employee discussions, cultural notes)
    and merges into existing company records.
    """

    base_url = "https://www.fishbowlapp.com"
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
                    "FishbowlScraper: attempt %d/%d failed for %s: %s",
                    attempt, self.max_retries, url, exc,
                )
                await asyncio.sleep(wait)

        logger.error("FishbowlScraper: all attempts failed for %s", url)
        raise last_exc  # type: ignore[misc]

    async def scrape_company(self, company_name: str) -> dict | None:
        """Scrape Fishbowl for company discussion insights.

        Returns supplementary data to merge into existing company records,
        or None if the company cannot be found.
        """
        normalized = normalize_company(company_name)

        try:
            search_url = f"{self.base_url}/search?q={company_name.replace(' ', '+')}"
            response = await self._fetch(search_url)
            soup = BeautifulSoup(response.text, "html.parser")

            # Extract discussion threads
            discussions: list[str] = []
            for post_el in soup.select(".post-content, .discussion-text")[:10]:
                text = post_el.get_text(strip=True)
                if text and len(text) > 20:
                    discussions.append(text[:500])  # Truncate long posts

            # Extract pros/cons from discussion themes
            additional_pros: list[str] = []
            additional_cons: list[str] = []
            for discussion in discussions:
                lower = discussion.lower()
                if any(kw in lower for kw in ["great", "love", "good culture", "wlb", "work life balance"]):
                    additional_pros.append(discussion[:200])
                elif any(kw in lower for kw in ["toxic", "bad", "poor", "overwork", "layoff"]):
                    additional_cons.append(discussion[:200])

            if not discussions:
                logger.info("FishbowlScraper: no discussions found for %s", company_name)
                return None

            return {
                "name_normalized": normalized,
                "additional_pros": additional_pros[:3],
                "additional_cons": additional_cons[:3],
                "discussion_count": len(discussions),
            }
        except Exception:
            logger.exception("FishbowlScraper: failed to scrape %s", company_name)
            return None

    async def merge_into_company(self, data: dict) -> None:
        """Merge Fishbowl insights into existing company record."""
        try:
            result = (
                self.supabase.table("companies")
                .select("pros, cons")
                .eq("name_normalized", data["name_normalized"])
                .maybe_single()
                .execute()
            )

            if not result.data:
                logger.info("FishbowlScraper: no company record for %s, skipping merge", data["name_normalized"])
                return

            existing_pros = result.data.get("pros") or []
            existing_cons = result.data.get("cons") or []

            # Append Fishbowl insights, avoiding duplicates
            new_pros = existing_pros + [
                p for p in data.get("additional_pros", [])
                if p not in existing_pros
            ]
            new_cons = existing_cons + [
                c for c in data.get("additional_cons", [])
                if c not in existing_cons
            ]

            self.supabase.table("companies").update({
                "pros": new_pros[:10],  # Cap at 10
                "cons": new_cons[:10],
            }).eq("name_normalized", data["name_normalized"]).execute()

            logger.info("FishbowlScraper: merged insights for %s", data["name_normalized"])
        except Exception:
            logger.exception("FishbowlScraper: failed to merge %s", data["name_normalized"])

    async def run(self, company_names: list[str]) -> int:
        """Scrape and merge Fishbowl insights for a list of companies."""
        logger.info("FishbowlScraper: starting scrape for %d companies", len(company_names))
        merged = 0

        try:
            for name in company_names:
                data = await self.scrape_company(name)
                if data:
                    await self.merge_into_company(data)
                    merged += 1
        finally:
            await self.close()

        logger.info("FishbowlScraper: completed. %d/%d companies merged.", merged, len(company_names))
        return merged
