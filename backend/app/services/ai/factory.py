from __future__ import annotations

import logging

from app.config import settings
from app.services.ai.base import AIProvider

logger = logging.getLogger(__name__)


def get_ai_provider() -> AIProvider | None:
    """Create an AI provider instance based on the AI_PROVIDER env var.

    Returns None if the required API key is not configured,
    allowing services to fall back to rule-based scoring.
    """
    provider_name = settings.AI_PROVIDER.lower()

    try:
        if provider_name == "claude":
            from app.services.ai.claude import ClaudeProvider

            return ClaudeProvider()
        elif provider_name == "openai":
            from app.services.ai.openai_provider import OpenAIProvider

            return OpenAIProvider()
        else:
            logger.warning("Unknown AI provider: %s", settings.AI_PROVIDER)
            return None
    except ValueError:
        logger.warning(
            "AI provider '%s' not available (API key not set). "
            "AI features will use rule-based fallbacks.",
            provider_name,
        )
        return None
