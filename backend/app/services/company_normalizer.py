"""Company name normalization for cross-source matching.

Used by: job scrapers, LinkedIn CSV import, referral discovery, company insights.
"""

from __future__ import annotations

import re

STRIP_SUFFIXES = [
    "private limited",
    "pvt ltd",
    "pvt. ltd.",
    "pvt. ltd",
    "pvt ltd.",
    "limited",
    "ltd.",
    "ltd",
    "incorporated",
    "inc.",
    "inc",
    "corporation",
    "corp.",
    "corp",
    "technologies",
    "technology",
    "solutions",
    "consulting",
    "consultancy",
    "services",
    "systems",
    "software",
    "india",
    "global",
    "enterprises",
    "llp",
    "llc",
    "co.",
    "co",
]

# Map common abbreviations and variations to canonical names.
KNOWN_ALIASES: dict[str, str] = {
    "tcs": "tata consultancy services",
    "tata consultancy": "tata consultancy services",
    "hcl": "hcl technologies",
    "hcl tech": "hcl technologies",
    "infy": "infosys",
    "wipro tech": "wipro",
    "amazon india": "amazon",
    "amazon development centre": "amazon",
    "amazon dev center": "amazon",
    "google india": "google",
    "microsoft india": "microsoft",
    "microsoft idt": "microsoft",
    "flipkart internet": "flipkart",
    "walmart labs": "walmart",
    "walmart global tech": "walmart",
    "meta platforms": "meta",
    "facebook": "meta",
    "facebook india": "meta",
    "apple india": "apple",
    "ibm india": "ibm",
    "oracle india": "oracle",
    "oracle financial": "oracle",
    "samsung india": "samsung",
    "samsung r&d": "samsung",
    "adobe india": "adobe",
    "adobe systems": "adobe",
    "salesforce india": "salesforce",
    "sap india": "sap",
    "sap labs": "sap",
    "deloitte india": "deloitte",
    "deloitte consulting": "deloitte",
    "ernst & young": "ey",
    "ernst and young": "ey",
    "kpmg india": "kpmg",
    "pwc india": "pwc",
    "pricewaterhousecoopers": "pwc",
    "accenture india": "accenture",
    "cognizant technology": "cognizant",
    "cts": "cognizant",
    "tech mahindra": "tech mahindra",
    "l&t infotech": "ltimindtree",
    "lti": "ltimindtree",
    "mindtree": "ltimindtree",
    "mphasis": "mphasis",
    "capgemini india": "capgemini",
    "paytm": "paytm",
    "one97 communications": "paytm",
    "phonepe": "phonepe",
    "razorpay": "razorpay",
    "swiggy": "swiggy",
    "bundl technologies": "swiggy",
    "zomato": "zomato",
    "ola": "ola",
    "ani technologies": "ola",
    "uber india": "uber",
    "byju's": "byjus",
    "think & learn": "byjus",
    "cred": "cred",
    "dream11": "dream11",
    "dream sports": "dream11",
    "meesho": "meesho",
    "zerodha": "zerodha",
    "groww": "groww",
    "freshworks": "freshworks",
    "zoho": "zoho",
    "zoho corporation": "zoho",
    "jio": "reliance jio",
    "reliance jio infocomm": "reliance jio",
    "jio platforms": "reliance jio",
    "reliance industries": "reliance",
    "ril": "reliance",
    "bharti airtel": "airtel",
    "airtel": "airtel",
    "hdfc bank": "hdfc bank",
    "icici bank": "icici bank",
    "axis bank": "axis bank",
    "kotak mahindra bank": "kotak mahindra bank",
    "state bank of india": "sbi",
    "sbi": "sbi",
    "infosys bpm": "infosys",
    "infosys consulting": "infosys",
}

# Precompute suffix regex pattern (longest first to avoid partial matches).
_suffix_pattern = re.compile(
    r"\b(?:" + "|".join(re.escape(s) for s in sorted(STRIP_SUFFIXES, key=len, reverse=True)) + r")\s*$",
    re.IGNORECASE,
)


def normalize(name: str) -> str:
    """Normalize a company name for matching across sources.

    Steps:
    1. Lowercase and strip whitespace
    2. Remove common suffixes (Pvt Ltd, Technologies, etc.)
    3. Check alias table for known mappings
    4. Collapse whitespace and special characters
    5. Return canonical form
    """
    if not name:
        return ""

    # Lowercase and strip.
    result = name.lower().strip()

    # Remove content in parentheses — e.g. "Google (India)"
    result = re.sub(r"\s*\([^)]*\)", "", result)

    # Collapse whitespace early.
    result = re.sub(r"\s+", " ", result).strip()

    # Check alias table before stripping (catches "tata consultancy services pvt ltd").
    if result in KNOWN_ALIASES:
        return KNOWN_ALIASES[result]

    # Strip suffixes iteratively, checking aliases at each step.
    prev = ""
    while prev != result:
        prev = result
        result = _suffix_pattern.sub("", result).strip()
        result = result.rstrip(".,;:-").strip()

        # Check alias after each strip round.
        if result in KNOWN_ALIASES:
            return KNOWN_ALIASES[result]

    # Collapse whitespace.
    result = re.sub(r"\s+", " ", result).strip()

    return result
