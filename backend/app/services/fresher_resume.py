"""Generate structured fresher resume template from profile data.

Produces a structured JSON resume optimized for campus placements
and fresher hiring in the Indian market.
"""

from __future__ import annotations


def generate_fresher_resume(profile: dict) -> dict:
    """Build a structured fresher resume from profile data.

    Prioritizes: Education > Projects > Internships > Certifications > Skills
    (opposite of experienced resumes which lead with work experience).
    """
    name = profile.get("full_name", "")
    email = profile.get("email", "")
    phone = profile.get("phone", "")
    location = profile.get("location_city", "")
    linkedin = profile.get("linkedin_profile_url", "")

    # Education — lead section for freshers
    education = profile.get("education") or []
    edu_entries = []
    for edu in education:
        if isinstance(edu, dict):
            entry: dict = {
                "degree": edu.get("degree", ""),
                "college": edu.get("college", ""),
                "year": edu.get("year"),
            }
            gpa = edu.get("gpa")
            if gpa and float(gpa) >= 7.0:
                entry["gpa"] = gpa
                entry["show_gpa"] = True
            else:
                entry["show_gpa"] = False
            edu_entries.append(entry)

    # Skills — grouped by category
    skills = profile.get("skills") or []

    # Projects — second most important section
    projects = profile.get("projects") or []
    proj_entries = []
    for proj in projects:
        if isinstance(proj, dict) and proj.get("name"):
            proj_entries.append({
                "name": proj.get("name", ""),
                "description": proj.get("description", ""),
                "tech_stack": proj.get("tech_stack", []),
                "url": proj.get("url", ""),
            })

    # Internships
    internships = profile.get("internships") or []
    intern_entries = []
    for intern in internships:
        if isinstance(intern, dict) and intern.get("title"):
            intern_entries.append({
                "title": intern.get("title", ""),
                "company": intern.get("company", ""),
                "from_date": intern.get("from_date", ""),
                "to_date": intern.get("to_date", ""),
                "description": intern.get("description", ""),
            })

    # Certifications
    certifications = profile.get("certifications") or []
    cert_entries = []
    for cert in certifications:
        if isinstance(cert, dict) and cert.get("name"):
            cert_entries.append({
                "name": cert.get("name", ""),
                "issuer": cert.get("issuer", ""),
                "year": cert.get("year"),
                "url": cert.get("url", ""),
            })

    # Completeness score — how ready is this resume
    completeness_items = {
        "name": bool(name),
        "education": len(edu_entries) > 0,
        "skills": len(skills) >= 3,
        "projects": len(proj_entries) >= 1,
        "internships": len(intern_entries) >= 1,
        "certifications": len(cert_entries) >= 1,
        "resume_file": bool(profile.get("resume_url")),
    }
    completeness_score = round(
        sum(completeness_items.values()) / len(completeness_items) * 100
    )

    # Improvement suggestions
    suggestions: list[dict] = []
    if not completeness_items["education"]:
        suggestions.append({
            "priority": "high",
            "field": "education",
            "action": "Add your college and degree — most companies require this for campus placements",
        })
    if not completeness_items["projects"]:
        suggestions.append({
            "priority": "high",
            "field": "projects",
            "action": "Add at least 2 projects with tech stack and descriptions — this is your primary experience",
        })
    elif len(proj_entries) < 2:
        suggestions.append({
            "priority": "medium",
            "field": "projects",
            "action": "Add more projects — aim for 2-3 to show breadth of skills",
        })
    if len(skills) < 5:
        suggestions.append({
            "priority": "medium",
            "field": "skills",
            "action": "Add more skills — aim for 5-10 relevant technical skills for better job matching",
        })
    if not completeness_items["internships"]:
        suggestions.append({
            "priority": "medium",
            "field": "internships",
            "action": "Add internships if you have any — they significantly boost your profile",
        })
    if not completeness_items["certifications"]:
        suggestions.append({
            "priority": "low",
            "field": "certifications",
            "action": "Add certifications (AWS, Google, Coursera, etc.) to validate self-learning",
        })

    return {
        "template": "fresher",
        "sections_order": [
            "header",
            "education",
            "skills",
            "projects",
            "internships",
            "certifications",
        ],
        "header": {
            "name": name,
            "email": email,
            "phone": phone,
            "location": location,
            "linkedin": linkedin,
        },
        "education": edu_entries,
        "skills": skills,
        "projects": proj_entries,
        "internships": intern_entries,
        "certifications": cert_entries,
        "completeness_score": completeness_score,
        "completeness_items": completeness_items,
        "suggestions": suggestions,
        "tips": [
            "Keep your resume to 1 page",
            "Lead with Education — it's your strongest section as a fresher",
            "Include CGPA only if 7.0+ (hide if below)",
            "Add GitHub links for all projects",
            "Use action verbs: Built, Developed, Implemented, Designed",
            "Quantify where possible: 'Reduced load time by 40%'",
            "List relevant coursework if it matches target roles",
        ],
    }
