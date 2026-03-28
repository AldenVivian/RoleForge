"""LinkedIn connection import service.

Parses LinkedIn's "Download Your Data" CSV export and normalizes connections
for referral discovery.
"""

from __future__ import annotations

import csv
import io
import logging
from datetime import date, datetime

from app.services.company_normalizer import normalize as normalize_company

logger = logging.getLogger(__name__)

# Ordered list of encodings to attempt when decoding LinkedIn CSV exports
_ENCODINGS = ["utf-8-sig", "utf-8", "windows-1252", "iso-8859-1", "cp1252", "latin-1"]


def _decode_csv_bytes(file_content: bytes) -> str:
    """Decode CSV bytes, trying multiple encodings with graceful fallback."""
    for encoding in _ENCODINGS:
        try:
            return file_content.decode(encoding)
        except (UnicodeDecodeError, ValueError):
            continue

    # Last resort: decode with replacement characters
    logger.warning("All encoding attempts failed, using utf-8 with error replacement")
    return file_content.decode("utf-8", errors="replace")


def parse_linkedin_csv(file_content: bytes) -> list[dict]:
    """Parse a LinkedIn connections CSV export into structured records.

    LinkedIn CSV columns (may vary):
    - First Name, Last Name, Email Address, Company, Position, Connected On
    - URL (LinkedIn profile URL)

    Handles multiple encodings and column name variations.
    """
    text = _decode_csv_bytes(file_content)
    reader = csv.DictReader(io.StringIO(text))

    if reader.fieldnames is None:
        return []

    # Normalize column headers (LinkedIn sometimes varies capitalization/spacing)
    col_map = _build_column_map(reader.fieldnames)

    connections: list[dict] = []
    for row in reader:
        first_name = _get_field(row, col_map, "first_name")
        last_name = _get_field(row, col_map, "last_name")

        if not first_name or not last_name:
            continue

        company = _get_field(row, col_map, "company")
        company_norm = normalize_company(company) if company else None

        connected_on = _parse_date(_get_field(row, col_map, "connected_on"))

        connections.append(
            {
                "first_name": first_name.strip(),
                "last_name": last_name.strip(),
                "email": _get_field(row, col_map, "email") or None,
                "linkedin_profile_url": _get_field(row, col_map, "url") or None,
                "current_company": company.strip() if company else None,
                "company_normalized": company_norm or None,
                "current_title": _get_field(row, col_map, "position") or None,
                "connected_on": connected_on,
                "import_source": "csv",
            }
        )

    return connections


# Column name variations LinkedIn uses
_COLUMN_ALIASES: dict[str, list[str]] = {
    "first_name": ["first name", "firstname", "first_name"],
    "last_name": ["last name", "lastname", "last_name"],
    "email": ["email address", "email", "emailaddress", "e-mail"],
    "company": ["company", "organization", "company name"],
    "position": ["position", "title", "job title"],
    "connected_on": ["connected on", "connectedon", "connected_on", "date connected"],
    "url": ["url", "profile url", "linkedin url", "profileurl"],
}


def _build_column_map(fieldnames: list[str]) -> dict[str, str]:
    """Map our internal field names to actual CSV column names."""
    normalized = {f.strip().lower(): f for f in fieldnames}
    col_map: dict[str, str] = {}
    for internal_name, aliases in _COLUMN_ALIASES.items():
        for alias in aliases:
            if alias in normalized:
                col_map[internal_name] = normalized[alias]
                break
    return col_map


def _get_field(row: dict, col_map: dict[str, str], field: str) -> str | None:
    """Safely get a field value from a row using the column map."""
    col = col_map.get(field)
    if not col:
        return None
    val = row.get(col, "").strip()
    return val if val else None


def _parse_date(value: str | None) -> date | None:
    """Parse various date formats from LinkedIn CSV."""
    if not value:
        return None

    for fmt in ("%d %b %Y", "%Y-%m-%d", "%m/%d/%Y", "%d/%m/%Y", "%b %d, %Y"):
        try:
            return datetime.strptime(value.strip(), fmt).date()
        except ValueError:
            continue

    return None


async def import_connections_csv(
    supabase,
    user_id: str,
    file_content: bytes,
) -> dict:
    """Parse CSV and upsert connections into the database.

    Returns import stats: total_parsed, imported, skipped_duplicates, companies_matched.
    """
    records = parse_linkedin_csv(file_content)
    total_parsed = len(records)
    imported = 0
    skipped = 0

    for record in records:
        record["user_id"] = user_id

        # Upsert based on (user_id, linkedin_profile_url) if URL exists,
        # otherwise insert and let DB handle uniqueness.
        try:
            if record.get("linkedin_profile_url"):
                result = (
                    supabase.table("referral_connections")
                    .upsert(
                        record,
                        on_conflict="user_id,linkedin_profile_url",
                    )
                    .execute()
                )
            else:
                result = (
                    supabase.table("referral_connections")
                    .insert(record)
                    .execute()
                )
            if result.data:
                imported += 1
            else:
                skipped += 1
        except Exception:
            skipped += 1

    # Count companies that match job listings
    companies_matched = 0
    try:
        conn_companies = (
            supabase.table("referral_connections")
            .select("company_normalized")
            .eq("user_id", user_id)
            .not_.is_("company_normalized", "null")
            .execute()
        )
        if conn_companies.data:
            unique_companies = {r["company_normalized"] for r in conn_companies.data}
            for company in unique_companies:
                job_check = (
                    supabase.table("jobs")
                    .select("id", count="exact")
                    .eq("company_normalized", company)
                    .eq("is_active", True)
                    .limit(1)
                    .execute()
                )
                if job_check.count and job_check.count > 0:
                    companies_matched += 1
    except Exception:
        pass

    # Update connections count on profile
    try:
        count_result = (
            supabase.table("referral_connections")
            .select("id", count="exact")
            .eq("user_id", user_id)
            .execute()
        )
        supabase.table("profiles").update(
            {"connections_count": count_result.count or 0}
        ).eq("id", user_id).execute()
    except Exception:
        pass

    return {
        "total_parsed": total_parsed,
        "imported": imported,
        "skipped_duplicates": skipped,
        "companies_matched": companies_matched,
    }
