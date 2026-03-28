"""Quick script to test job scrapers manually.

Usage:
    python test_scraper.py                  # runs all free scrapers
    python test_scraper.py remotive         # run specific scraper
    python test_scraper.py greenhouse
    python test_scraper.py jsearch          # needs RAPIDAPI_KEY in .env
    python test_scraper.py adzuna           # needs ADZUNA_APP_ID + ADZUNA_APP_KEY
    python test_scraper.py naukri           # direct scrape (may be blocked)
    python test_scraper.py linkedin         # direct scrape (may be blocked)
    python test_scraper.py all              # runs everything
"""

import asyncio
import sys

from app.db.supabase import get_service_client


SCRAPERS = {
    "remotive": ("app.scrapers.remotive", "RemotiveScraper"),
    "greenhouse": ("app.scrapers.greenhouse", "GreenhouseScraper"),
    "jsearch": ("app.scrapers.jsearch", "JSearchScraper"),
    "adzuna": ("app.scrapers.adzuna", "AdzunaScraper"),
    "naukri": ("app.scrapers.naukri", "NaukriScraper"),
    "linkedin": ("app.scrapers.linkedin", "LinkedInScraper"),
}

# These work without any API keys.
FREE_SCRAPERS = ["remotive", "greenhouse"]


async def run_scraper(name: str, max_pages: int = 1):
    """Run a single scraper and print results."""
    if name not in SCRAPERS:
        print(f"Unknown scraper: {name}")
        print(f"Available: {', '.join(SCRAPERS.keys())}")
        return 0

    module_path, class_name = SCRAPERS[name]

    import importlib
    module = importlib.import_module(module_path)
    scraper_cls = getattr(module, class_name)

    supabase = get_service_client()
    scraper = scraper_cls(supabase)

    print(f"\n{'='*50}")
    print(f"Running {name} scraper (max_pages={max_pages})...")
    print(f"{'='*50}")

    count = await scraper.run(max_pages=max_pages)
    print(f"[{name}] Done — stored {count} jobs.\n")
    return count


async def main():
    source = sys.argv[1] if len(sys.argv) > 1 else "free"
    max_pages = int(sys.argv[2]) if len(sys.argv) > 2 else 1

    total = 0

    if source == "all":
        for name in SCRAPERS:
            total += await run_scraper(name, max_pages)
    elif source == "free":
        for name in FREE_SCRAPERS:
            total += await run_scraper(name, max_pages)
    else:
        total = await run_scraper(source, max_pages)

    print(f"\n{'='*50}")
    print(f"TOTAL: {total} jobs stored across all sources.")
    print(f"{'='*50}")


if __name__ == "__main__":
    asyncio.run(main())
