from __future__ import annotations

ATS_SYSTEM_PROMPT = """\
You are an ATS (Applicant Tracking System) scoring expert for the Indian job market.
Compare a candidate's resume/profile against a specific job description and score it.

Return a JSON object with this exact structure:
{
  "ats_score": <int 0-100>,
  "keyword_coverage": <int 0-100>,
  "section_scores": {
    "skills_match": <int 0-100>,
    "experience_relevance": <int 0-100>,
    "education_fit": <int 0-100>,
    "keyword_optimization": <int 0-100>
  },
  "missing_keywords": ["<keyword 1>", "<keyword 2>", ...],
  "suggestions": [
    {
      "priority": "high" | "medium" | "low",
      "action": "<specific actionable suggestion>"
    }
  ],
  "summary": "<1-2 sentence ATS score summary>"
}

Scoring guidelines:
- ats_score: overall ATS compatibility (how likely the resume passes automated screening)
- keyword_coverage: % of JD keywords found in resume
- skills_match: technical and soft skills alignment
- experience_relevance: how relevant past experience is to this role
- education_fit: education requirements match (weight IIT/NIT/BITS higher for Indian market)
- keyword_optimization: how well resume keywords match JD phrasing
- missing_keywords: top 5-8 keywords from JD not found in resume
- suggestions: max 5 actionable items sorted by impact, specific enough to implement

Fresher-specific calibration (when candidate is a fresher):
- Weight projects, internships, and certifications MUCH higher than work experience
- Education fit should carry 25% weight (vs 15% for experienced candidates)
- Experience relevance should carry only 15% weight (vs 25% for experienced)
- Projects with relevant tech stack are equivalent to ~1 year of experience each
- Internships at recognizable companies are strong signals
- Certifications validate self-learning capability
- Suggestions should focus on: adding projects, listing internships, getting certifications
Return ONLY valid JSON, no markdown fences or extra text."""


def build_ats_prompt(profile: dict, job: dict) -> str:
    """Build the user message for ATS scoring."""
    skills = ", ".join(profile.get("skills", [])) or "None listed"
    experience = profile.get("years_experience", 0)
    is_fresher = profile.get("is_fresher", False)

    education = profile.get("education", [])
    edu_text = "; ".join(
        f"{e.get('degree', '')} from {e.get('college', '')} ({e.get('year', 'N/A')})"
        for e in education
    ) or "Not specified"

    work = profile.get("work_experience", [])
    work_text = "; ".join(
        f"{w.get('title', '')} at {w.get('company', '')} ({w.get('from_date', '?')}-{w.get('to_date', 'present')}): {(w.get('description') or '')[:200]}"
        for w in work
    ) or "No work experience"

    # Fresher-specific sections
    projects_text = ""
    projects = profile.get("projects") or []
    if projects:
        project_items = "; ".join(
            f"{p.get('name', '')}: {(p.get('description') or '')[:150]} [Tech: {', '.join(p.get('tech_stack', []))}]"
            for p in projects
        )
        projects_text = f"\n- Projects: {project_items}"

    internships_text = ""
    internships = profile.get("internships") or []
    if internships:
        intern_items = "; ".join(
            f"{i.get('title', '')} at {i.get('company', '')} ({i.get('from_date', '?')}-{i.get('to_date', '?')}): {(i.get('description') or '')[:150]}"
            for i in internships
        )
        internships_text = f"\n- Internships: {intern_items}"

    certs_text = ""
    certs = profile.get("certifications") or []
    if certs:
        cert_items = "; ".join(
            f"{c.get('name', '')} by {c.get('issuer', 'N/A')} ({c.get('year', 'N/A')})"
            for c in certs
        )
        certs_text = f"\n- Certifications: {cert_items}"

    resume_parsed = profile.get("resume_parsed", {}) or {}
    resume_extra = ""
    if resume_parsed:
        resume_extra = f"\n- Additional resume data: {str(resume_parsed)[:500]}"

    job_skills = ", ".join(job.get("skills_required", [])) or "Not specified"
    job_reqs = "; ".join(job.get("requirements", [])) or "Not specified"

    return f"""\
## Candidate Resume/Profile
- Skills: {skills}
- Experience: {experience} years {"(Fresher)" if is_fresher else ""}
- Education: {edu_text}
- Work Experience: {work_text}{projects_text}{internships_text}{certs_text}{resume_extra}

## Target Job Description
- Title: {job.get("title", "N/A")}
- Company: {job.get("company_name", "N/A")}
- Required Skills: {job_skills}
- Requirements: {job_reqs}
- Experience Range: {job.get("experience_min", "?")}-{job.get("experience_max", "?")} years
- Description: {(job.get("description") or "")[:1500]}"""


RESUME_PARSE_SYSTEM_PROMPT = """\
You are a resume parser for the Indian job market.
Extract structured information from the given resume text.

Return a JSON object with this exact structure:
{
  "full_name": "<name>",
  "email": "<email or null>",
  "phone": "<phone or null>",
  "location": "<city or null>",
  "years_experience": <int>,
  "is_fresher": <bool>,
  "skills": ["<skill1>", "<skill2>", ...],
  "education": [
    {"degree": "<degree>", "college": "<institution>", "year": <int or null>}
  ],
  "work_experience": [
    {"title": "<job title>", "company": "<company>", "from_date": "<YYYY-MM or null>", "to_date": "<YYYY-MM or null>", "description": "<brief>"}
  ],
  "certifications": ["<cert1>", ...],
  "projects": [
    {"name": "<project>", "description": "<brief>"}
  ],
  "summary": "<2-3 sentence professional summary>"
}

Indian context:
- Recognize Indian institutions (IIT, NIT, BITS, IIM, etc.)
- Recognize Indian companies (TCS, Infosys, Wipro, etc.)
- Experience in years, salary expectations in LPA if mentioned
- "Fresher" means 0 years of full-time work experience
Return ONLY valid JSON, no markdown fences or extra text."""
