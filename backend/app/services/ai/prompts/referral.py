"""Referral message prompt templates.

Six templates with a shared system prompt for generating personalized
referral request messages targeting the Indian professional context.
"""

from __future__ import annotations

SYSTEM_PROMPT = """\
You are a professional communication assistant helping Indian job seekers
craft referral request messages.

Guidelines:
- Tone: Respectful and professional, following Indian business communication norms
- Never be overly casual or use slang
- Use "Sir/Ma'am" only if the contact is significantly senior; otherwise use first name
- Be concise: LinkedIn DM 100-200 words, Email 150-250 words, WhatsApp 80-150 words
- Always include: who you are, how you're connected, what role you're interested in, a specific ask
- Never be pushy or entitled about the referral
- Include a graceful out: "I completely understand if this isn't possible"
- Do not use emojis in professional messages
- Return ONLY the message text, no extra commentary or formatting"""

TEMPLATES: dict[str, str] = {
    "warm_1st_degree": """\
Write a referral request message from {sender_name} to {contact_name}.

Context:
- They are 1st-degree LinkedIn connections
- {contact_name} works as {contact_title} at {target_company}
- {sender_name} is interested in the {target_role} role at {target_company}
- Shared signals: {shared_signals}
- Channel: {channel}

Candidate background:
{sender_summary}

Job context:
{job_summary}

IMPORTANT: The very first sentence MUST name-drop the shared connection or
shared signal (e.g., mutual employer, alma mater, shared group). Research shows
this increases response rates by 56%. Then be specific about the role and why
the candidate is a good fit. Keep it natural and conversational while remaining
professional.""",

    "cold_2nd_degree": """\
Write a referral request message from {sender_name} to {contact_name}.

Context:
- They are connected through a mutual contact: {intermediary_name}
- {contact_name} works as {contact_title} at {target_company}
- {sender_name} is interested in the {target_role} role at {target_company}
- Shared signals: {shared_signals}
- Channel: {channel}

Candidate background:
{sender_summary}

Job context:
{job_summary}

IMPORTANT: The very first sentence MUST name the mutual connection
({intermediary_name}) to establish credibility — this is the strongest
opener for 2nd-degree outreach. Be respectful of the fact that this is
not a direct connection. Keep the ask clear but humble.""",

    "alumni_network": """\
Write a referral request message from {sender_name} to {contact_name}.

Context:
- They share an alma mater: {alma_mater}
- {contact_name} works as {contact_title} at {target_company}
- {sender_name} is interested in the {target_role} role at {target_company}
- Shared signals: {shared_signals}
- Channel: {channel}

Candidate background:
{sender_summary}

Job context:
{job_summary}

IMPORTANT: The very first sentence MUST mention the shared alma mater
({alma_mater}) by name — this is the strongest opener for alumni outreach.
Indian alumni networks are strong, especially from IITs/NITs/IIMs — leverage
that bond while remaining respectful. If the candidate is a fresher, mention
campus context.""",

    "community_referrer": """\
Write a referral request message from {sender_name} to {contact_name}.

Context:
- {contact_name} has opted in as a community referrer on RoleForge
- {contact_name} works as {contact_title} at {target_company}
- {sender_name} is interested in the {target_role} role at {target_company}
- Shared signals: {shared_signals}
- Channel: {channel}

Candidate background:
{sender_summary}

Job context:
{job_summary}

IMPORTANT: If there are any shared signals (alma mater, previous employer,
shared group), the very first sentence MUST mention them. This is a structured
request to a willing referrer. Be professional and concise. Include a brief
candidate pitch (skills, experience, why this role). Acknowledge their
willingness to help. Make it easy for them to refer by providing all relevant
details upfront.""",

    "follow_up_gentle": """\
Write a gentle follow-up message from {sender_name} to {contact_name}.

Context:
- Original message was sent {days_since_sent} days ago
- {contact_name} works at {target_company}
- The original request was about the {target_role} role
- Channel: {channel}

Write a brief, polite follow-up that:
- Acknowledges they are likely busy
- Briefly restates the ask (one sentence)
- Offers to provide any additional information
- Remains warm and non-pushy
- Is shorter than the original message""",

    "follow_up_final": """\
Write a final follow-up message from {sender_name} to {contact_name}.

Context:
- Original message was sent {days_since_sent} days ago
- A gentle follow-up was already sent
- {contact_name} works at {target_company}
- The original request was about the {target_role} role
- Channel: {channel}

Write a brief, gracious final follow-up that:
- Is very short (2-3 sentences max)
- Acknowledges this is the last follow-up
- Provides a graceful exit ("completely understand if this isn't the right time")
- Thanks them regardless of outcome
- Leaves the door open for future connection""",
}

CHANNEL_GUIDELINES: dict[str, str] = {
    "linkedin_dm": "Format for LinkedIn direct message. Keep under 200 words. No subject line needed.",
    "email": "Format as a professional email with a subject line. Keep body under 250 words. Start with a greeting, end with a professional sign-off.",
    "whatsapp": "Format for WhatsApp message. Keep under 150 words. Slightly more conversational but still professional. No subject line.",
}


def build_sender_summary(profile: dict) -> str:
    """Build a concise sender summary from user profile."""
    parts = []
    name = profile.get("full_name") or "the candidate"
    parts.append(f"Name: {name}")

    if profile.get("is_fresher"):
        parts.append("Experience: Fresher")
    elif profile.get("years_experience"):
        parts.append(f"Experience: {profile['years_experience']} years")

    if profile.get("skills"):
        skills = profile["skills"][:8]  # top 8 skills
        parts.append(f"Key skills: {', '.join(skills)}")

    if profile.get("location_city"):
        parts.append(f"Location: {profile['location_city']}")

    prefs = profile.get("preferences") or {}
    if prefs.get("desired_role"):
        parts.append(f"Desired role: {prefs['desired_role']}")

    education = profile.get("education") or []
    if education:
        latest = education[0]
        edu_str = latest.get("degree", "")
        if latest.get("college"):
            edu_str += f" from {latest['college']}"
        if edu_str:
            parts.append(f"Education: {edu_str}")

    work = profile.get("work_experience") or []
    if work:
        current = work[0]
        work_str = f"Current/recent: {current.get('title', 'N/A')} at {current.get('company', 'N/A')}"
        parts.append(work_str)

    return "\n".join(parts)


def build_job_summary(job: dict | None) -> str:
    """Build a concise job summary."""
    if not job:
        return "No specific job listing provided."

    parts = []
    parts.append(f"Role: {job.get('title', 'N/A')}")
    parts.append(f"Company: {job.get('company_name', 'N/A')}")

    if job.get("skills_required"):
        parts.append(f"Required skills: {', '.join(job['skills_required'][:6])}")
    if job.get("experience_min") is not None:
        parts.append(f"Experience: {job.get('experience_min', '?')}-{job.get('experience_max', '?')} years")
    if job.get("location"):
        parts.append(f"Location: {job['location']}")
    if job.get("salary_min_lpa"):
        parts.append(f"Salary: {job.get('salary_min_lpa')}-{job.get('salary_max_lpa', '?')} LPA")

    return "\n".join(parts)


def build_message_prompt(
    template_type: str,
    context: dict,
) -> str:
    """Build the full prompt for message generation.

    Args:
        template_type: One of the TEMPLATES keys.
        context: Dict with keys matching template placeholders.

    Returns:
        Formatted prompt string.
    """
    template = TEMPLATES.get(template_type)
    if not template:
        raise ValueError(f"Unknown template type: {template_type}. Valid: {list(TEMPLATES.keys())}")

    # Add channel guidelines
    channel = context.get("channel", "linkedin_dm")
    channel_guide = CHANNEL_GUIDELINES.get(channel, CHANNEL_GUIDELINES["linkedin_dm"])

    prompt = template.format(**context)
    prompt += f"\n\nChannel formatting: {channel_guide}"

    return prompt
