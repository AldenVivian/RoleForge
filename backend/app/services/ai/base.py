from __future__ import annotations

from abc import ABC, abstractmethod
from typing import AsyncIterator


class AIProvider(ABC):
    """Abstract base class for AI providers. Swap Claude/OpenAI without code changes."""

    @abstractmethod
    async def chat(
        self,
        messages: list[dict],
        system: str = "",
        temperature: float = 0.7,
        max_tokens: int = 2048,
    ) -> str:
        """Single-turn completion. Returns full response text."""
        ...

    @abstractmethod
    async def chat_stream(
        self,
        messages: list[dict],
        system: str = "",
        temperature: float = 0.7,
        max_tokens: int = 2048,
    ) -> AsyncIterator[str]:
        """Streaming completion. Yields text chunks."""
        ...

    @abstractmethod
    async def embed(self, text: str) -> list[float]:
        """Generate embedding vector for text. Used for semantic job matching."""
        ...
