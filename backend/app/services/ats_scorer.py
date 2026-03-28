from __future__ import annotations

import json
import logging
import re

from app.services.ai.base import AIProvider
from app.services.ai.prompts.resume import ATS_SYSTEM_PROMPT, build_ats_prompt

logger = logging.getLogger(__name__)

# Common tech keywords to look for in job descriptions
_TECH_KEYWORDS = {
    "python", "java", "javascript", "typescript", "golang", "go", "rust", "c++",
    "ruby", "php", "scala", "kotlin", "swift", "dart", "r", "sql", "nosql",
    "react", "angular", "vue", "svelte", "next.js", "nuxt", "remix",
    "node.js", "express", "fastapi", "django", "flask", "spring", "rails",
    "aws", "gcp", "azure", "docker", "kubernetes", "terraform", "ansible",
    "jenkins", "github actions", "ci/cd", "gitlab",
    "postgresql", "mysql", "mongodb", "redis", "elasticsearch", "kafka",
    "graphql", "rest", "grpc", "microservices", "serverless",
    "machine learning", "deep learning", "nlp", "computer vision",
    "pytorch", "tensorflow", "scikit-learn", "pandas", "numpy",
    "agile", "scrum", "jira", "confluence",
    "git", "linux", "nginx", "apache",
    "html", "css", "tailwind", "sass", "webpack", "vite",
    "figma", "storybook", "jest", "pytest", "cypress", "selenium",
    "data engineering", "etl", "airflow", "spark", "hadoop",
    "system design", "distributed systems", "api design",
}


def _extract_description_keywords(description: str | None) -> set[str]:
    """Extract tech-relevant keywords from a job description."""
    if not description:
        return set()

    text = description.lower()
    found: set[str] = set()

    for kw in _TECH_KEYWORDS:
        # Use word boundary matching for single words, substring for multi-word
        if " " in kw:
            if kw in text:
                found.add(kw)
        else:
            if re.search(rf"\b{re.escape(kw)}\b", text):
                found.add(kw)

    return found


def _compute_rule_based_ats(profile: dict, job: dict) -> dict:
    """Fast rule-based ATS scoring without AI. Used as fallback."""
    is_fresher = profile.get("is_fresher", False)
    user_skills = {s.lower() for s in (profile.get("skills") or [])}
    job_skills = {s.lower() for s in (job.get("skills_required") or [])}

    # Also extract keywords from job description text
    desc_keywords = _extract_description_keywords(job.get("description"))
    # Merge: description keywords that aren't already in skills_required
    all_job_keywords = job_skills | desc_keywords

    # Keyword coverage — use combined set for more comprehensive matching
    if all_job_keywords:
        matched = user_skills & all_job_keywords
        keyword_coverage = int(len(matched) / len(all_job_keywords) * 100)
        missing = [s for s in sorted(all_job_keywords) if s not in user_skills]
    elif job_skills:
        matched = user_skills & job_skills
        keyword_coverage = int(len(matched) / len(job_skills) * 100)
        missing = [s for s in job.get("skills_required", []) if s.lower() not in user_skills]
    else:
        keyword_coverage = 50
        missing = []

    # Skills match (same as keyword for rule-based)
    skills_match = keyword_coverage

    # Experience relevance — fresher calibration
    user_exp = profile.get("years_experience", 0)
    exp_min = job.get("experience_min")
    exp_max = job.get("experience_max")

    if is_fresher:
        # For freshers: weight projects and internships as experience proxies
        projects = profile.get("projects") or []
        internships = profile.get("internships") or []
        certs = profile.get("certifications") or []
        # Each project/internship counts as partial experience signal
        practical_signals = len(projects) + len(internships) + len(certs) * 0.5
        # If the job accepts freshers (experience_min <= 1), full score with signals
        if exp_min is not None and exp_min <= 1:
            experience_relevance = min(100, 70 + int(practical_signals * 5))
        elif exp_min is not None:
            # Job requires experience but user is fresher — softer penalty with signals
            gap = exp_min
            base = max(20, 100 - gap * 20)
            experience_relevance = min(100, base + int(practical_signals * 5))
        else:
            experience_relevance = min(100, 60 + int(practical_signals * 5))
    else:
        if exp_min is not None and exp_max is not None:
            if exp_min <= user_exp <= exp_max:
                experience_relevance = 100
            elif user_exp < exp_min:
                experience_relevance = max(0, 100 - (exp_min - user_exp) * 25)
            else:
                experience_relevance = max(60, 100 - (user_exp - exp_max) * 10)
        else:
            experience_relevance = 70

    # Education fit — fresher calibration (education matters more)
    education = profile.get("education") or []
    if is_fresher and education:
        education_fit = 75  # Higher baseline: education is their main credential
    else:
        education_fit = 60  # Default without AI analysis

    # Overall ATS score — adjusted weights for freshers
    if is_fresher:
        # Projects/internships weight more, experience weight less
        ats_score = int(
            skills_match * 0.35
            + experience_relevance * 0.15
            + education_fit * 0.25
            + keyword_coverage * 0.25
        )
    else:
        ats_score = int(
            skills_match * 0.35
            + experience_relevance * 0.25
            + education_fit * 0.15
            + keyword_coverage * 0.25
        )

    suggestions = []
    if missing:
        for kw in missing[:3]:
            suggestions.append({
                "priority": "high",
                "action": f'Add "{kw}" to your skills section',
            })

    if is_fresher:
        projects = profile.get("projects") or []
        internships = profile.get("internships") or []
        certs = profile.get("certifications") or []
        if not projects:
            suggestions.append({
                "priority": "high",
                "action": "Add projects to showcase hands-on experience with relevant technologies",
            })
        if not internships:
            suggestions.append({
                "priority": "medium",
                "action": "Add internship experience to strengthen your profile",
            })
        if not certs:
            suggestions.append({
                "priority": "low",
                "action": "Add certifications to demonstrate validated skills",
            })
    elif user_exp == 0:
        suggestions.append({
            "priority": "medium",
            "action": "Add internships or project experience to strengthen your profile",
        })

    return {
        "ats_score": ats_score,
        "keyword_coverage": keyword_coverage,
        "section_scores": {
            "skills_match": skills_match,
            "experience_relevance": experience_relevance,
            "education_fit": education_fit,
            "keyword_optimization": keyword_coverage,
        },
        "missing_keywords": missing[:8],
        "suggestions": suggestions[:5],
        "summary": f"Rule-based ATS score: {ats_score}/100",
    }


async def compute_ats_score(
    ai: AIProvider | None,
    profile: dict,
    job: dict,
) -> dict:
    """Compute ATS compatibility score for a resume against a job.

    Returns dict with ats_score, keyword_coverage, section_scores,
    missing_keywords, suggestions, summary.
    """
    if ai is None:
        return _compute_rule_based_ats(profile, job)

    try:
        prompt = build_ats_prompt(profile, job)
        response = await ai.chat(
            messages=[{"role": "user", "content": prompt}],
            system=ATS_SYSTEM_PROMPT,
            temperature=0.2,
            max_tokens=1024,
        )
        result = json.loads(response)
        if "ats_score" not in result:
            raise ValueError("Missing ats_score in AI response")
        return result
    except Exception:
        logger.warning("AI ATS scoring failed, falling back to rule-based", exc_info=True)
        return _compute_rule_based_ats(profile, job)
