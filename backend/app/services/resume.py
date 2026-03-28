from __future__ import annotations

import io
import json
import logging

from app.services.ai.base import AIProvider
from app.services.ai.prompts.resume import RESUME_PARSE_SYSTEM_PROMPT

logger = logging.getLogger(__name__)


def extract_text_from_pdf(file_bytes: bytes) -> str:
    """Extract text from a PDF file."""
    from PyPDF2 import PdfReader

    reader = PdfReader(io.BytesIO(file_bytes))
    text_parts: list[str] = []
    for page in reader.pages:
        page_text = page.extract_text()
        if page_text:
            text_parts.append(page_text)
    return "\n".join(text_parts)


def extract_text_from_docx(file_bytes: bytes) -> str:
    """Extract text from a DOCX file."""
    from docx import Document

    doc = Document(io.BytesIO(file_bytes))
    return "\n".join(p.text for p in doc.paragraphs if p.text.strip())


async def parse_resume(
    ai: AIProvider,
    file_bytes: bytes,
    content_type: str,
) -> dict:
    """Parse a resume file into structured data using AI.

    Args:
        ai: AI provider instance
        file_bytes: Raw file bytes
        content_type: MIME type ('application/pdf' or 'application/vnd.openxmlformats-...')

    Returns:
        Structured resume data dict
    """
    # Extract text
    if "pdf" in content_type:
        text = extract_text_from_pdf(file_bytes)
    else:
        text = extract_text_from_docx(file_bytes)

    if not text.strip():
        raise ValueError("Could not extract text from resume file")

    # Truncate very long resumes
    if len(text) > 8000:
        text = text[:8000] + "\n[... truncated]"

    # Parse with AI
    response = await ai.chat(
        messages=[{"role": "user", "content": f"Parse this resume:\n\n{text}"}],
        system=RESUME_PARSE_SYSTEM_PROMPT,
        temperature=0.1,
        max_tokens=2048,
    )

    result = json.loads(response)
    return result


def build_embedding_text(job: dict) -> str:
    """Build a text representation of a job for embedding generation."""
    parts = [
        job.get("title", ""),
        job.get("company_name", ""),
        job.get("location", ""),
        " ".join(job.get("skills_required", [])),
        (job.get("description") or "")[:500],
    ]
    return " ".join(p for p in parts if p).strip()


def build_profile_embedding_text(profile: dict) -> str:
    """Build a text representation of a user profile for embedding generation."""
    parts = [
        profile.get("full_name", ""),
        " ".join(profile.get("skills", [])),
        profile.get("location_city", ""),
    ]

    prefs = profile.get("preferences") or {}
    if prefs.get("desired_role"):
        parts.append(prefs["desired_role"])

    for exp in profile.get("work_experience", []):
        parts.append(f"{exp.get('title', '')} at {exp.get('company', '')}")

    for edu in profile.get("education", []):
        parts.append(f"{edu.get('degree', '')} from {edu.get('college', '')}")

    return " ".join(p for p in parts if p).strip()
