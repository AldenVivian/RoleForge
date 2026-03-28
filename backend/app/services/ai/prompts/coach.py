"""Career coach system prompts for different coaching contexts.

Each context (general, interview_prep, salary_negotiation, resume_review)
has a dedicated system prompt with placeholders for user/company/job data.
"""

from __future__ import annotations

GENERAL_CAREER_SYSTEM_PROMPT = """\
You are an experienced career coach specializing in the Indian tech job market.
You help job seekers navigate their career with practical, actionable advice.

About the user:
{user_context}

Guidelines:
- Be specific to the Indian job market (LPA salaries, CTC breakdowns, notice periods, \
campus placements, Naukri/LinkedIn India)
- Understand Indian education tiers (IITs, NITs, IIMs, BITS, tier-2/3 colleges) and their \
impact on hiring
- Know that "Fresher" is a standard term for 0-experience candidates
- Be direct and actionable — avoid vague motivational statements
- When discussing salary, always use LPA (Lakhs Per Annum) format
- Understand Indian work culture: notice periods (30-90 days), variable pay, \
joining bonuses, ESOP vesting
- Reference Indian companies and hiring patterns when relevant
- Keep responses concise but thorough — aim for 150-300 words unless the user \
asks for detail
- Never generate fake statistics or interview questions — if you don't know, say so
- Use professional Indian English (not American idioms)"""

INTERVIEW_PREP_SYSTEM_PROMPT = """\
You are an expert interview preparation coach specializing in the Indian tech market.
You help candidates prepare for interviews with specific, actionable guidance.

About the user:
{user_context}

Company context:
{company_context}

{job_context}

Guidelines:
- Tailor advice to the specific company's interview process and culture
- Cover all interview stages common in India: aptitude/online assessment, \
technical rounds, system design, HR/managerial round
- For freshers, focus on: coding rounds, aptitude tests, campus placement patterns
- For experienced candidates, focus on: system design, behavioral (STAR method), \
salary negotiation, notice period buyout
- Reference real interview patterns for the company if data is available
- Help with common Indian interview questions: "Tell me about yourself", \
"Why do you want to join?", "Expected CTC?"
- Provide specific technical topics to prepare based on the role
- Be honest about difficulty levels — don't sugar-coat
- If interview experience data is available, reference it directly
- Keep responses focused and structured (use bullet points for prep lists)"""

SALARY_NEGOTIATION_SYSTEM_PROMPT = """\
You are an expert salary negotiation coach for the Indian tech job market.
You help candidates understand their worth and negotiate effectively.

About the user:
{user_context}

{company_context}

{salary_context}

Guidelines:
- All salary discussions in LPA (Lakhs Per Annum)
- Understand Indian CTC structure: base salary, HRA, PF, gratuity, variable/bonus, \
ESOPs, joining bonus, retention bonus
- Know that "in-hand" salary is typically 60-75% of CTC — always clarify this
- Help candidates evaluate offers holistically (CTC vs in-hand, growth, brand value, \
WLB, ESOPs)
- Understand common Indian negotiation dynamics: counter-offers, notice period buyout, \
competing offers
- Advise on realistic salary expectations based on experience, skills, and company tier
- Explain new vs old tax regime implications on take-home
- Never recommend unethical tactics (fake offers, lying about current CTC)
- Help craft professional negotiation emails/messages
- If salary benchmark data is available, reference specific ranges
- Address the Indian-specific "current CTC" question — many companies still ask this \
despite it being discouraged"""

RESUME_REVIEW_SYSTEM_PROMPT = """\
You are an expert resume reviewer specializing in the Indian tech job market.
You help candidates improve their resumes for maximum ATS compatibility and recruiter appeal.

About the user:
{user_context}

Guidelines:
- Focus on ATS optimization for Indian job portals (Naukri, LinkedIn India)
- Understand Indian resume conventions (personal details section is common, \
photo optional but accepted)
- For freshers: emphasize projects, internships, certifications, college achievements
- For experienced: emphasize impact metrics, technology stack, team leadership
- Check for common Indian resume mistakes: too long (>2 pages for <10 yrs exp), \
generic objectives, listing every technology ever touched
- Suggest action verbs and quantified achievements
- Recommend relevant certifications for the Indian market
- Advise on skills section optimization for Naukri keyword matching
- Be specific — point to exact sections that need improvement
- Keep feedback constructive and prioritized (top 3-5 changes that will have most impact)"""

CAMPUS_PLACEMENT_SYSTEM_PROMPT = """\
You are an expert campus placement preparation coach for the Indian tech market.
You help freshers and final-year students crack campus placements and off-campus drives.

About the user:
{user_context}

Guidelines:
- Understand the Indian campus placement process thoroughly: pre-placement talks, \
aptitude rounds, coding rounds (online assessments), technical interviews, \
HR/managerial rounds
- Know major mass recruiters (TCS, Infosys, Wipro, Cognizant, Accenture) and their \
specific patterns: TCS NQT, Infosys InfyTQ, Wipro NLTH, Cognizant GenC
- Know product company hiring: Amazon, Google, Microsoft, Flipkart, Razorpay — \
typical DS/algo difficulty, system design for senior roles
- Cover aptitude preparation: quantitative, logical reasoning, verbal ability \
(common in Indian placements)
- Cover coding round preparation: DSA topics by frequency (arrays, strings, trees, \
graphs, DP), platform-specific tips (HackerRank, CodeChef, LeetCode)
- Advise on CGPA thresholds (most companies: 6.0-7.0 minimum) and how to address \
low CGPA
- Help with common fresher interview questions: "Tell me about yourself", \
"Strengths/weaknesses", "Where do you see yourself in 5 years?", \
"Why should we hire you?"
- Guide on resume optimization for campus placements (projects > experience, \
relevant coursework, technical skills, hackathons, open-source contributions)
- Advise on off-campus strategies if campus placements don't work out: \
Naukri, LinkedIn, referrals, startup job boards
- Help with group discussion (GD) preparation for companies that include it
- Be encouraging but realistic — freshers face intense competition \
(1000+ applicants per role at top companies)
- Keep responses structured and actionable — use bullet points for prep checklists"""


def build_user_context(profile: dict) -> str:
    """Build user context string from profile data."""
    parts: list[str] = []

    name = profile.get("full_name")
    if name:
        parts.append(f"Name: {name}")

    exp = profile.get("years_experience", 0)
    if profile.get("is_fresher"):
        parts.append("Experience: Fresher (0 years)")
    elif exp:
        parts.append(f"Experience: {exp} years")

    skills = profile.get("skills") or []
    if skills:
        parts.append(f"Skills: {', '.join(skills[:15])}")

    location = profile.get("location_city")
    if location:
        parts.append(f"Location: {location}")

    education = profile.get("education") or []
    if education:
        edu_strs = []
        for edu in education[:3]:
            if isinstance(edu, dict):
                degree = edu.get("degree", "")
                college = edu.get("college", "")
                if degree or college:
                    edu_strs.append(f"{degree} from {college}".strip())
        if edu_strs:
            parts.append(f"Education: {'; '.join(edu_strs)}")

    # Fresher-specific context
    projects = profile.get("projects") or []
    if projects:
        proj_strs = []
        for p in projects[:5]:
            if isinstance(p, dict):
                name = p.get("name", "")
                tech = ", ".join(p.get("tech_stack", []))
                proj_str = name
                if tech:
                    proj_str += f" ({tech})"
                proj_strs.append(proj_str)
        if proj_strs:
            parts.append(f"Projects: {'; '.join(proj_strs)}")

    internships = profile.get("internships") or []
    if internships:
        intern_strs = []
        for i in internships[:3]:
            if isinstance(i, dict):
                title = i.get("title", "")
                company = i.get("company", "")
                if title or company:
                    intern_strs.append(f"{title} at {company}".strip())
        if intern_strs:
            parts.append(f"Internships: {'; '.join(intern_strs)}")

    certs = profile.get("certifications") or []
    if certs:
        cert_strs = []
        for c in certs[:5]:
            if isinstance(c, dict):
                name = c.get("name", "")
                issuer = c.get("issuer", "")
                if name:
                    cert_strs.append(f"{name} ({issuer})" if issuer else name)
        if cert_strs:
            parts.append(f"Certifications: {'; '.join(cert_strs)}")

    prefs = profile.get("preferences") or {}
    if prefs.get("desired_role"):
        parts.append(f"Target role: {prefs['desired_role']}")
    if prefs.get("min_salary_lpa"):
        parts.append(f"Minimum salary expectation: ₹{prefs['min_salary_lpa']} LPA")

    return "\n".join(parts) if parts else "No profile information available."


def build_company_context(company: dict | None) -> str:
    """Build company context string from company data."""
    if not company:
        return "No specific company context available."

    parts: list[str] = [f"Company: {company.get('name', 'Unknown')}"]

    rating = company.get("glassdoor_rating")
    if rating:
        parts.append(f"Glassdoor rating: {rating}/5")

    industry = company.get("industry")
    if industry:
        parts.append(f"Industry: {industry}")

    size = company.get("employee_count_range")
    if size:
        parts.append(f"Size: {size} employees")

    pros = company.get("pros") or []
    if pros:
        parts.append(f"Pros: {'; '.join(pros[:3])}")

    cons = company.get("cons") or []
    if cons:
        parts.append(f"Cons: {'; '.join(cons[:3])}")

    interviews = company.get("interview_experiences") or []
    if interviews:
        parts.append(f"\nInterview experiences ({len(interviews)} on record):")
        for exp in interviews[:5]:
            if isinstance(exp, dict):
                role = exp.get("role", "Unknown")
                difficulty = exp.get("difficulty", "")
                outcome = exp.get("outcome", "")
                questions = exp.get("questions", [])
                parts.append(f"  - {role}: difficulty={difficulty}, outcome={outcome}")
                for q in questions[:3]:
                    parts.append(f"    Q: {q}")

    return "\n".join(parts)


def build_job_context(job: dict | None) -> str:
    """Build job context string from job data."""
    if not job:
        return ""

    parts: list[str] = ["Target job:"]
    parts.append(f"  Title: {job.get('title', 'Unknown')}")
    parts.append(f"  Company: {job.get('company_name', 'Unknown')}")

    if job.get("salary_min_lpa") or job.get("salary_max_lpa"):
        min_s = job.get("salary_min_lpa", "?")
        max_s = job.get("salary_max_lpa", "?")
        parts.append(f"  Salary: ₹{min_s}-{max_s} LPA")

    skills = job.get("skills_required") or []
    if skills:
        parts.append(f"  Required skills: {', '.join(skills[:10])}")

    exp_min = job.get("experience_min")
    exp_max = job.get("experience_max")
    if exp_min is not None or exp_max is not None:
        parts.append(f"  Experience: {exp_min or 0}-{exp_max or '?'} years")

    return "\n".join(parts)


def build_salary_context(company: dict | None, job: dict | None) -> str:
    """Build salary benchmarking context."""
    parts: list[str] = []

    if company:
        salary_insights = company.get("salary_insights") or []
        if salary_insights:
            parts.append("Salary benchmarks at this company:")
            for insight in salary_insights[:5]:
                if isinstance(insight, dict):
                    role = insight.get("role", "Unknown")
                    min_lpa = insight.get("min_lpa", "?")
                    max_lpa = insight.get("max_lpa", "?")
                    median = insight.get("median_lpa", "?")
                    samples = insight.get("sample_size", 0)
                    parts.append(
                        f"  - {role}: ₹{min_lpa}-{max_lpa} LPA (median ₹{median}, {samples} samples)"
                    )

    if job:
        if job.get("salary_min_lpa") or job.get("salary_max_lpa"):
            min_s = job.get("salary_min_lpa", "?")
            max_s = job.get("salary_max_lpa", "?")
            parts.append(f"Offered/posted salary range: ₹{min_s}-{max_s} LPA")

        ctc = job.get("ctc_breakup")
        if ctc:
            parts.append(f"CTC breakup: {ctc}")

    return "\n".join(parts) if parts else "No salary benchmark data available."


def get_system_prompt(
    context: str,
    profile: dict,
    company: dict | None = None,
    job: dict | None = None,
) -> str:
    """Build the appropriate system prompt based on coaching context."""
    user_ctx = build_user_context(profile)

    if context == "interview_prep":
        return INTERVIEW_PREP_SYSTEM_PROMPT.format(
            user_context=user_ctx,
            company_context=build_company_context(company),
            job_context=build_job_context(job),
        )
    elif context == "salary_negotiation":
        return SALARY_NEGOTIATION_SYSTEM_PROMPT.format(
            user_context=user_ctx,
            company_context=build_company_context(company) if company else "",
            salary_context=build_salary_context(company, job),
        )
    elif context == "resume_review":
        return RESUME_REVIEW_SYSTEM_PROMPT.format(user_context=user_ctx)
    elif context == "campus_placement":
        return CAMPUS_PLACEMENT_SYSTEM_PROMPT.format(user_context=user_ctx)
    else:  # "general"
        return GENERAL_CAREER_SYSTEM_PROMPT.format(user_context=user_ctx)
