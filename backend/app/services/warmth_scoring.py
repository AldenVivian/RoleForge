"""Warmth scoring algorithm for referral paths.

Scores connections 0-100 based on relationship strength and shared background.
Tiers: Hot (>=70), Warm (>=40), Cool (<40).
"""

from __future__ import annotations

import re
from datetime import date, timedelta
from decimal import Decimal

SCORING_FACTORS: dict[str, dict] = {
    # Connection type
    "linkedin_1st_degree": {"points": 30, "label": "Direct LinkedIn connection"},
    "community_referrer": {"points": 25, "label": "Opted in to refer on RoleForge"},
    "linkedin_2nd_degree": {"points": 15, "label": "Reachable through mutual contact"},

    # Shared background
    "same_alma_mater_premier": {"points": 20, "label": "Same IIT/NIT/BITS/IIM"},
    "same_alma_mater_other": {"points": 10, "label": "Same college"},
    "same_previous_employer": {"points": 15, "label": "Worked at same company before"},

    # Proximity signals
    "same_department": {"points": 10, "label": "Works in target role's department"},
    "same_city": {"points": 5, "label": "Same metro area"},
    "senior_title": {"points": 5, "label": "Manager/Director/VP level"},

    # Connection strength
    "connected_5y_plus": {"points": 10, "label": "Connected for 5+ years"},
    "connected_2y_plus": {"points": 5, "label": "Connected for 2+ years"},

    # Community signals
    "high_success_rate": {"points": 10, "label": "Referrer with >50% success rate"},
}

HOT_THRESHOLD = 70
WARM_THRESHOLD = 40

# Premier Indian institutions for alumni matching.
# Abbreviations are matched with word boundaries to avoid false positives
# (e.g. "iit" must not match "IT India Trading").
_PREMIER_ABBREVIATIONS = {
    "iit", "iitb", "iitd", "iitm", "iitk", "iitkgp", "iith", "iitr",
    "iitg", "iitp", "iitbhu", "iitbbs",
    "nit", "nitk", "nitt", "nitw", "nitr", "nits",
    "bits", "iim", "iima", "iimb", "iimc", "iiml", "iimk", "iimi",
    "iisc", "isi",
    "dtu", "nsut",
}

_PREMIER_FULL_NAMES = [
    "indian institute of technology",
    "national institute of technology",
    "bits pilani",
    "birla institute of technology",
    "iim ahmedabad", "iim bangalore", "iim calcutta",
    "iim lucknow", "iim kozhikode", "iim indore",
    "indian institute of management",
    "indian institute of science",
    "indian statistical institute",
    "delhi technological university",
    "netaji subhas university of technology",
]

# Pre-compile a single regex: word-boundary match for abbreviations,
# then OR with full-name substring patterns.
_PREMIER_PATTERN = re.compile(
    "|".join(
        [rf"\b{re.escape(abbr)}\b" for abbr in sorted(_PREMIER_ABBREVIATIONS, key=len, reverse=True)]
        + [re.escape(name) for name in _PREMIER_FULL_NAMES]
    ),
    re.IGNORECASE,
)


def _is_premier(institution: str | None) -> bool:
    if not institution:
        return False
    return bool(_PREMIER_PATTERN.search(institution.strip()))


def _connection_tenure_years(connected_on: date | None) -> float | None:
    if not connected_on:
        return None
    delta = date.today() - connected_on
    return delta.days / 365.25


def _is_senior_title(title: str | None) -> bool:
    if not title:
        return False
    senior_keywords = {
        "manager", "director", "vp", "vice president", "head",
        "lead", "principal", "senior", "staff", "chief",
    }
    lower = title.lower()
    return any(kw in lower for kw in senior_keywords)


def compute_warmth(
    *,
    channel: str,
    user_profile: dict,
    connection: dict | None = None,
    referrer_profile: dict | None = None,
    target_department: str | None = None,
) -> dict:
    """Compute warmth score for a referral path.

    Returns: {"score": Decimal, "tier": str, "factors": [{"key": ..., "label": ..., "points": ...}]}
    """
    factors: list[dict] = []
    total = 0

    def add(key: str) -> None:
        nonlocal total
        f = SCORING_FACTORS[key]
        factors.append({"key": key, "label": f["label"], "points": f["points"]})
        total += f["points"]

    # Channel type
    if channel == "linkedin_1st":
        add("linkedin_1st_degree")
    elif channel == "linkedin_2nd":
        add("linkedin_2nd_degree")
    elif channel == "community":
        add("community_referrer")

    # Shared alma mater
    user_education = user_profile.get("education") or []
    user_colleges = {
        e.get("college", "").lower().strip()
        for e in user_education
        if e.get("college")
    }

    contact_education: list[str] = []
    if connection:
        for edu in connection.get("education") or []:
            inst = edu.get("institution", "") or edu.get("college", "")
            if inst:
                contact_education.append(inst.lower().strip())
    if referrer_profile and referrer_profile.get("alma_mater"):
        contact_education.append(referrer_profile["alma_mater"].lower().strip())

    shared_college = user_colleges & set(contact_education)
    if shared_college:
        is_premier = any(_is_premier(c) for c in shared_college)
        # Fresher adjustment: double the alumni weight
        is_fresher = user_profile.get("is_fresher", False)
        if is_premier:
            add("same_alma_mater_premier")
            if is_fresher:
                # Double premier alumni for freshers
                factors[-1]["points"] *= 2
                total += SCORING_FACTORS["same_alma_mater_premier"]["points"]
        else:
            add("same_alma_mater_other")
            if is_fresher:
                factors[-1]["points"] *= 2
                total += SCORING_FACTORS["same_alma_mater_other"]["points"]

    # Same previous employer
    user_companies = {
        we.get("company", "").lower().strip()
        for we in (user_profile.get("work_experience") or [])
        if we.get("company")
    }
    contact_past = set()
    if connection:
        contact_past = {c.lower().strip() for c in (connection.get("past_companies") or [])}
        if connection.get("current_company"):
            contact_past.add(connection["current_company"].lower().strip())
    if user_companies & contact_past:
        add("same_previous_employer")

    # Department match
    contact_title = (connection or {}).get("current_title") or (referrer_profile or {}).get("job_title")
    if target_department and contact_title:
        if target_department.lower() in contact_title.lower():
            add("same_department")

    # Same city
    user_city = (user_profile.get("location_city") or "").lower().strip()
    contact_location = ""
    if connection and connection.get("location"):
        contact_location = connection["location"].lower().strip()
    if user_city and contact_location and user_city in contact_location:
        add("same_city")

    # Senior title
    if _is_senior_title(contact_title):
        add("senior_title")

    # Connection tenure
    if connection and connection.get("connected_on"):
        connected_on = connection["connected_on"]
        if isinstance(connected_on, str):
            try:
                connected_on = date.fromisoformat(connected_on)
            except (ValueError, TypeError):
                connected_on = None
        if connected_on:
            years = _connection_tenure_years(connected_on)
            if years and years >= 5:
                add("connected_5y_plus")
            elif years and years >= 2:
                add("connected_2y_plus")

    # Community referrer success rate
    if referrer_profile:
        total_given = referrer_profile.get("total_referrals_given", 0)
        successful = referrer_profile.get("successful_referrals", 0)
        if total_given >= 3 and successful / total_given > 0.5:
            add("high_success_rate")

    # Cap at 100
    score = min(total, 100)

    if score >= HOT_THRESHOLD:
        tier = "hot"
    elif score >= WARM_THRESHOLD:
        tier = "warm"
    else:
        tier = "cool"

    return {
        "score": Decimal(str(score)),
        "tier": tier,
        "factors": factors,
    }
