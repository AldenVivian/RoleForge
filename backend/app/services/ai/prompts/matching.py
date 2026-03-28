from __future__ import annotations

MATCH_SYSTEM_PROMPT = """\
You are a job matching analyst for the Indian job market.
Evaluate how well a candidate's profile matches a job description.

Return a JSON object with this exact structure:
{
  "overall_score": <int 0-100>,
  "category_scores": {
    "skills": <int 0-100>,
    "experience": <int 0-100>,
    "location": <int 0-100>,
    "salary": <int 0-100>
  },
  "strengths": ["<strength 1>", "<strength 2>", ...],
  "gaps": ["<gap 1>", "<gap 2>", ...],
  "summary": "<1-2 sentence match summary>"
}

Scoring guidelines:
- skills: % of required skills the candidate has (exact + semantically similar)
- experience: fit based on years and domain relevance (fresher = 0 years)
- location: 100 if match or remote, 50 if willing to relocate, 0 if mismatch
- salary: 100 if job range meets candidate minimum, scaled down otherwise
- overall_score: weighted average (skills 40%, experience 30%, location 15%, salary 15%)

Return ONLY valid JSON, no markdown fences or extra text."""


def build_match_prompt(profile: dict, job: dict) -> str:
    """Build the user message for job matching."""
    skills = ", ".join(profile.get("skills", [])) or "Not specified"
    experience = profile.get("years_experience", 0)
    is_fresher = profile.get("is_fresher", False)
    location = profile.get("location_city", "Not specified")
    preferences = profile.get("preferences", {}) or {}
    min_salary = preferences.get("min_salary_lpa", "Not specified")
    desired_role = preferences.get("desired_role", "Not specified")
    remote_ok = preferences.get("remote_ok", False)

    job_skills = ", ".join(job.get("skills_required", [])) or "Not specified"
    job_location = job.get("location", "Not specified")
    job_remote = job.get("is_remote", False)
    salary_min = job.get("salary_min_lpa", "Not specified")
    salary_max = job.get("salary_max_lpa", "Not specified")
    exp_min = job.get("experience_min", "Not specified")
    exp_max = job.get("experience_max", "Not specified")

    return f"""\
## Candidate Profile
- Skills: {skills}
- Experience: {experience} years {"(Fresher)" if is_fresher else ""}
- Location: {location}
- Desired Role: {desired_role}
- Minimum Salary: {min_salary} LPA
- Open to Remote: {remote_ok}

## Job Description
- Title: {job.get("title", "N/A")}
- Company: {job.get("company_name", "N/A")}
- Required Skills: {job_skills}
- Experience Range: {exp_min}-{exp_max} years
- Location: {job_location}
- Remote: {job_remote}
- Salary Range: {salary_min}-{salary_max} LPA
- Description: {(job.get("description") or "")[:1000]}"""
