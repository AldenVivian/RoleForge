"""Simple Redis-based rate limiter for API endpoints."""

from __future__ import annotations

import time

import redis

from app.config import settings

_redis: redis.Redis | None = None


def _get_redis() -> redis.Redis:
    global _redis
    if _redis is None:
        _redis = redis.from_url(settings.REDIS_URL, decode_responses=True)
    return _redis


async def check_rate_limit(
    key: str,
    max_requests: int,
    window_seconds: int,
) -> tuple[bool, int]:
    """Check if a request is within the rate limit.

    Returns (allowed, remaining) where allowed is True if the request
    should proceed, and remaining is the number of requests left in the window.
    """
    r = _get_redis()
    full_key = f"ratelimit:{key}"

    pipe = r.pipeline()
    now = time.time()
    window_start = now - window_seconds

    # Remove expired entries
    pipe.zremrangebyscore(full_key, 0, window_start)
    # Count current entries
    pipe.zcard(full_key)
    # Add current request
    pipe.zadd(full_key, {str(now): now})
    # Set expiry on the key
    pipe.expire(full_key, window_seconds)

    results = pipe.execute()
    current_count = results[1]  # zcard result

    if current_count >= max_requests:
        # Over limit — remove the entry we just added
        r.zrem(full_key, str(now))
        return False, 0

    remaining = max(0, max_requests - current_count - 1)
    return True, remaining
