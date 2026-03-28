from __future__ import annotations

import asyncio
import json
import logging
from decimal import Decimal

from supabase import Client

from app.services.ai.base import AIProvider
from app.services.ai.prompts.matching import MATCH_SYSTEM_PROMPT, build_match_prompt

logger = logging.getLogger(__name__)


def _compute_rule_based_score(profile: dict, job: dict) -> dict:
    """Fast rule-based scoring without AI. Used as fallback and for pre-filtering."""
    is_fresher = profile.get("is_fresher", False)
    user_skills = {s.lower() for s in (profile.get("skills") or [])}
    job_skills = {s.lower() for s in (job.get("skills_required") or [])}

    # Skills overlap
    if job_skills:
        skills_score = int(len(user_skills & job_skills) / len(job_skills) * 100)
    else:
        skills_score = 50  # No skills listed = neutral

    # Experience fit — fresher-calibrated
    user_exp = profile.get("years_experience", 0)
    exp_min = job.get("experience_min")
    exp_max = job.get("experience_max")

    if is_fresher:
        # Fresher-friendly: jobs with experience_min 0-1 are great matches
        if exp_min is not None and exp_min <= 1:
            experience_score = 100
        elif exp_min is not None and exp_min <= 3:
            # Mildly out of range — projects/internships can compensate
            projects = profile.get("projects") or []
            internships = profile.get("internships") or []
            signals = len(projects) + len(internships)
            experience_score = max(40, 80 - (exp_min - 1) * 15 + signals * 5)
        elif exp_min is not None:
            experience_score = max(10, 60 - exp_min * 10)
        elif exp_max is not None:
            experience_score = 80  # No minimum = probably open to freshers
        else:
            experience_score = 70
    elif exp_min is not None and exp_max is not None:
        if exp_min <= user_exp <= exp_max:
            experience_score = 100
        elif user_exp < exp_min:
            gap = exp_min - user_exp
            experience_score = max(0, 100 - gap * 20)
        else:
            gap = user_exp - exp_max
            experience_score = max(50, 100 - gap * 10)  # Over-qualified is less penalized
    elif exp_min is not None:
        experience_score = 100 if user_exp >= exp_min else max(0, 100 - (exp_min - user_exp) * 20)
    else:
        experience_score = 70  # No experience requirement = decent match

    # Location
    user_location = (profile.get("location_city") or "").lower()
    job_location = (job.get("location") or "").lower()
    prefs = profile.get("preferences") or {}
    remote_ok = prefs.get("remote_ok", False)
    job_remote = job.get("is_remote", False)

    if job_remote or remote_ok:
        location_score = 100
    elif user_location and job_location and user_location in job_location:
        location_score = 100
    elif not job_location:
        location_score = 70
    else:
        location_score = 30

    # Salary
    min_salary = prefs.get("min_salary_lpa")
    job_max_salary = job.get("salary_max_lpa")
    if min_salary is not None and job_max_salary is not None:
        min_sal = float(min_salary)
        max_sal = float(job_max_salary)
        if max_sal >= min_sal:
            salary_score = 100
        else:
            ratio = max_sal / min_sal if min_sal > 0 else 0
            salary_score = max(0, int(ratio * 100))
    else:
        salary_score = 60  # Unknown = neutral

    overall = int(
        skills_score * 0.40
        + experience_score * 0.30
        + location_score * 0.15
        + salary_score * 0.15
    )

    return {
        "overall_score": overall,
        "category_scores": {
            "skills": skills_score,
            "experience": experience_score,
            "location": location_score,
            "salary": salary_score,
        },
        "strengths": [],
        "gaps": [],
        "summary": f"Rule-based match: {overall}%",
    }


async def compute_match_score(
    ai: AIProvider | None,
    profile: dict,
    job: dict,
    use_ai: bool = True,
) -> dict:
    """Compute match score between a user profile and a job.

    Returns dict with overall_score, category_scores, strengths, gaps, summary.
    Falls back to rule-based scoring if AI fails.
    """
    if not use_ai or ai is None:
        return _compute_rule_based_score(profile, job)

    try:
        prompt = build_match_prompt(profile, job)
        response = await ai.chat(
            messages=[{"role": "user", "content": prompt}],
            system=MATCH_SYSTEM_PROMPT,
            temperature=0.3,
            max_tokens=1024,
        )
        result = json.loads(response)
        # Validate expected keys
        if "overall_score" not in result:
            raise ValueError("Missing overall_score in AI response")
        return result
    except Exception:
        logger.warning("AI match scoring failed, falling back to rule-based", exc_info=True)
        return _compute_rule_based_score(profile, job)


async def get_matched_jobs(
    ai: AIProvider | None,
    supabase: Client,
    profile: dict,
    skip: int = 0,
    limit: int = 20,
) -> dict:
    """Get personalized job matches for a user profile.

    1. Pre-filter jobs using rule-based criteria
    2. Score top candidates with AI
    3. Return sorted by match score
    """
    # Build pre-filter query
    query = supabase.table("jobs").select("*", count="exact").eq("is_active", True)

    prefs = profile.get("preferences") or {}
    user_exp = profile.get("years_experience", 0)

    # Soft filters: don't exclude too aggressively
    if prefs.get("locations"):
        # Filter to preferred locations OR remote jobs
        locations = prefs["locations"]
        or_clauses = [f"location.ilike.%{loc}%" for loc in locations]
        or_clauses.append("is_remote.eq.true")
        query = query.or_(",".join(or_clauses))

    if prefs.get("min_salary_lpa"):
        query = query.gte("salary_max_lpa", float(prefs["min_salary_lpa"]) * 0.8)

    # Fetch a larger pool for scoring
    pool_size = min(limit * 5, 100)
    query = query.order("posted_at", desc=True).range(0, pool_size - 1)
    result = query.execute()

    if not result.data:
        return {"items": [], "total": 0, "skip": skip, "limit": limit}

    # Score each job with rule-based scoring for speed
    scored_jobs = []
    for job in result.data:
        score = _compute_rule_based_score(profile, job)
        scored_jobs.append({**job, "match_score": score["overall_score"], "match_details": score})

    # Sort by match score descending
    scored_jobs.sort(key=lambda j: j["match_score"], reverse=True)

    # Apply pagination
    total = len(scored_jobs)
    page = scored_jobs[skip : skip + limit]

    # AI-enrich top results (top 5) in parallel for speed
    top_n = page[:5]
    if top_n and ai is not None:
        async def _score_one(idx: int, job: dict) -> tuple[int, dict | None]:
            try:
                return idx, await compute_match_score(ai, profile, job, use_ai=True)
            except Exception:
                logger.warning("AI scoring failed for job %s", job.get("id"), exc_info=True)
                return idx, None

        results = await asyncio.gather(*[_score_one(i, j) for i, j in enumerate(top_n)])
        for idx, ai_score in results:
            if ai_score is not None:
                page[idx]["match_score"] = ai_score["overall_score"]
                page[idx]["match_details"] = ai_score

    # Re-sort after AI scoring
    page.sort(key=lambda j: j["match_score"], reverse=True)

    return {"items": page, "total": total, "skip": skip, "limit": limit}
