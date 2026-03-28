from __future__ import annotations

import re

from app.services.company_normalizer import normalize as normalize_company

# Common title normalization mappings
TITLE_ALIASES: dict[str, str] = {
    "sde": "software development engineer",
    "sde-1": "software development engineer 1",
    "sde-2": "software development engineer 2",
    "sde-3": "software development engineer 3",
    "sde 1": "software development engineer 1",
    "sde 2": "software development engineer 2",
    "sde 3": "software development engineer 3",
    "sse": "senior software engineer",
    "sr.": "senior",
    "jr.": "junior",
    "mgr": "manager",
    "engg": "engineer",
    "dev": "developer",
    "qa": "quality assurance",
    "devops": "devops engineer",
    "ml": "machine learning",
    "ds": "data scientist",
    "pm": "product manager",
    "ba": "business analyst",
    "ui/ux": "ui ux designer",
    "fullstack": "full stack",
    "full-stack": "full stack",
    "frontend": "front end",
    "front-end": "front end",
    "backend": "back end",
    "back-end": "back end",
}

# Seniority keywords in order
SENIORITY_LEVELS = [
    "intern",
    "fresher",
    "junior",
    "associate",
    "mid",
    "senior",
    "staff",
    "principal",
    "lead",
    "manager",
    "director",
    "vp",
    "head",
    "cto",
    "ceo",
]

# Common skills normalization
SKILL_ALIASES: dict[str, str] = {
    "js": "javascript",
    "ts": "typescript",
    "py": "python",
    "react.js": "react",
    "reactjs": "react",
    "react js": "react",
    "node.js": "nodejs",
    "node js": "nodejs",
    "vue.js": "vue",
    "vuejs": "vue",
    "angular.js": "angular",
    "angularjs": "angular",
    "next.js": "nextjs",
    "nextjs": "nextjs",
    "express.js": "express",
    "expressjs": "express",
    "mongo db": "mongodb",
    "postgres": "postgresql",
    "psql": "postgresql",
    "k8s": "kubernetes",
    "aws": "amazon web services",
    "gcp": "google cloud platform",
    "ml": "machine learning",
    "dl": "deep learning",
    "ai": "artificial intelligence",
    "ci/cd": "ci cd",
    "rest api": "rest",
    "restful": "rest",
    "graphql": "graphql",
    "sql server": "microsoft sql server",
    "mssql": "microsoft sql server",
    ".net": "dotnet",
    "c#": "csharp",
}


def normalize_title(title: str) -> str:
    """Normalize a job title for matching and deduplication."""
    normalized = title.lower().strip()

    # Remove common noise
    noise_patterns = [
        r"\(.*?\)",           # parenthesized text
        r"\bwfh\b",          # work from home
        r"\bwfo\b",          # work from office
        r"\bremote\b",
        r"\bhybrid\b",
        r"\bimmediate\s+joiner\b",
        r"\burgent\b",
        r"\bhiring\b",
        r"\b\d+\s*openings?\b",
        r"[|/\\]",           # separators
    ]
    for pattern in noise_patterns:
        normalized = re.sub(pattern, " ", normalized)

    # Apply title aliases
    for alias, canonical in TITLE_ALIASES.items():
        normalized = re.sub(rf"\b{re.escape(alias)}\b", canonical, normalized)

    # Collapse whitespace
    normalized = re.sub(r"\s+", " ", normalized).strip()

    return normalized


def normalize_skill(skill: str) -> str:
    """Normalize a skill name for matching."""
    normalized = skill.lower().strip()
    return SKILL_ALIASES.get(normalized, normalized)


def normalize_skills(skills: list[str]) -> list[str]:
    """Normalize and deduplicate a list of skills."""
    seen: set[str] = set()
    result: list[str] = []
    for skill in skills:
        norm = normalize_skill(skill)
        if norm and norm not in seen:
            seen.add(norm)
            result.append(norm)
    return result


def extract_seniority(title: str) -> str | None:
    """Extract seniority level from a job title."""
    lower = title.lower()
    for level in reversed(SENIORITY_LEVELS):
        if level in lower:
            return level
    return None


def infer_experience_range(title: str, description: str | None = None) -> tuple[int | None, int | None]:
    """Attempt to infer experience range from title and description text."""
    text = f"{title} {description or ''}".lower()

    # Match patterns like "3-5 years", "3+ years", "minimum 2 years"
    range_match = re.search(r"(\d+)\s*[-–to]+\s*(\d+)\s*(?:years?|yrs?)", text)
    if range_match:
        return int(range_match.group(1)), int(range_match.group(2))

    plus_match = re.search(r"(\d+)\+?\s*(?:years?|yrs?)\s*(?:of\s+)?(?:exp|experience)?", text)
    if plus_match:
        min_exp = int(plus_match.group(1))
        return min_exp, min_exp + 3

    # Seniority-based inference
    seniority = extract_seniority(title)
    seniority_ranges: dict[str, tuple[int, int]] = {
        "intern": (0, 0),
        "fresher": (0, 1),
        "junior": (0, 2),
        "associate": (1, 3),
        "mid": (3, 5),
        "senior": (5, 10),
        "staff": (8, 15),
        "principal": (10, 20),
        "lead": (7, 12),
        "manager": (8, 15),
        "director": (12, 20),
    }
    if seniority and seniority in seniority_ranges:
        return seniority_ranges[seniority]

    return None, None


def normalize_job(
    title: str,
    company_name: str,
    description: str | None = None,
    skills: list[str] | None = None,
    experience_min: int | None = None,
    experience_max: int | None = None,
) -> dict:
    """
    Normalize a raw job listing into standardized fields.

    Returns a dict with normalized fields ready for storage.
    """
    normalized_title = normalize_title(title)
    normalized_company = normalize_company(company_name)
    normalized_skills = normalize_skills(skills or [])

    # Infer experience if not provided
    if experience_min is None and experience_max is None:
        experience_min, experience_max = infer_experience_range(title, description)

    seniority = extract_seniority(title)

    return {
        "title_normalized": normalized_title,
        "company_normalized": normalized_company,
        "skills_normalized": normalized_skills,
        "experience_min": experience_min,
        "experience_max": experience_max,
        "seniority": seniority,
    }
