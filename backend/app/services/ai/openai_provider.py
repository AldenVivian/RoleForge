from __future__ import annotations

from typing import AsyncIterator

import openai

from app.config import settings
from app.services.ai.base import AIProvider


class OpenAIProvider(AIProvider):
    """AI provider using OpenAI's API."""

    def __init__(self) -> None:
        if not settings.OPENAI_API_KEY:
            raise ValueError(
                "OPENAI_API_KEY is not set. "
                "Set it in .env or switch AI_PROVIDER to 'claude'."
            )
        self._client = openai.AsyncOpenAI(api_key=settings.OPENAI_API_KEY)
        self._chat_model = "gpt-4o"
        self._embed_model = "text-embedding-3-small"

    def _convert_messages(
        self, messages: list[dict], system: str
    ) -> list[dict]:
        """Convert to OpenAI message format, prepending system message."""
        result: list[dict] = []
        if system:
            result.append({"role": "system", "content": system})
        result.extend(messages)
        return result

    async def chat(
        self,
        messages: list[dict],
        system: str = "",
        temperature: float = 0.7,
        max_tokens: int = 2048,
    ) -> str:
        openai_messages = self._convert_messages(messages, system)
        response = await self._client.chat.completions.create(
            model=self._chat_model,
            messages=openai_messages,
            temperature=temperature,
            max_tokens=max_tokens,
        )
        return response.choices[0].message.content or ""

    async def chat_stream(
        self,
        messages: list[dict],
        system: str = "",
        temperature: float = 0.7,
        max_tokens: int = 2048,
    ) -> AsyncIterator[str]:
        openai_messages = self._convert_messages(messages, system)
        stream = await self._client.chat.completions.create(
            model=self._chat_model,
            messages=openai_messages,
            temperature=temperature,
            max_tokens=max_tokens,
            stream=True,
        )
        async for chunk in stream:
            delta = chunk.choices[0].delta.content
            if delta:
                yield delta

    async def embed(self, text: str) -> list[float]:
        response = await self._client.embeddings.create(
            model=self._embed_model,
            input=text,
        )
        return response.data[0].embedding
