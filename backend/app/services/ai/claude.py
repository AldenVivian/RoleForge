from __future__ import annotations

from typing import AsyncIterator

import anthropic

from app.config import settings
from app.services.ai.base import AIProvider


class ClaudeProvider(AIProvider):
    """AI provider using Anthropic's Claude API."""

    def __init__(self) -> None:
        if not settings.ANTHROPIC_API_KEY:
            raise ValueError(
                "ANTHROPIC_API_KEY is not set. "
                "Set it in .env or switch AI_PROVIDER to 'openai'."
            )
        self._client = anthropic.AsyncAnthropic(api_key=settings.ANTHROPIC_API_KEY)
        self._model = "claude-sonnet-4-20250514"

    async def chat(
        self,
        messages: list[dict],
        system: str = "",
        temperature: float = 0.7,
        max_tokens: int = 2048,
    ) -> str:
        kwargs: dict = {
            "model": self._model,
            "max_tokens": max_tokens,
            "temperature": temperature,
            "messages": messages,
        }
        if system:
            kwargs["system"] = system

        response = await self._client.messages.create(**kwargs)
        return response.content[0].text

    async def chat_stream(
        self,
        messages: list[dict],
        system: str = "",
        temperature: float = 0.7,
        max_tokens: int = 2048,
    ) -> AsyncIterator[str]:
        kwargs: dict = {
            "model": self._model,
            "max_tokens": max_tokens,
            "temperature": temperature,
            "messages": messages,
        }
        if system:
            kwargs["system"] = system

        async with self._client.messages.stream(**kwargs) as stream:
            async for text in stream.text_stream:
                yield text

    async def embed(self, text: str) -> list[float]:
        # Claude doesn't have a native embedding API.
        # Use OpenAI embeddings if key is available, otherwise raise.
        if not settings.OPENAI_API_KEY:
            raise NotImplementedError(
                "Embedding requires OPENAI_API_KEY when using Claude as AI_PROVIDER. "
                "Set OPENAI_API_KEY for embedding generation."
            )
        # Lazy import to avoid requiring openai when not needed
        import openai

        client = openai.AsyncOpenAI(api_key=settings.OPENAI_API_KEY)
        response = await client.embeddings.create(
            model="text-embedding-3-small",
            input=text,
        )
        return response.data[0].embedding
