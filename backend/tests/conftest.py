"""Shared test fixtures for the RoleForge backend test suite."""

from __future__ import annotations

from unittest.mock import AsyncMock, MagicMock, patch
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.models.user import UserProfile


@pytest.fixture
def user_id():
    """A consistent UUID for test user."""
    return str(uuid4())


@pytest.fixture
def user_profile(user_id):
    """A minimal user profile for dependency injection."""
    return UserProfile(
        id=user_id,
        email="testuser@example.com",
        full_name="Test User",
        skills=["python", "react"],
        years_experience=3,
        location_city="Bangalore",
    )


@pytest.fixture
def mock_supabase():
    """Mock Supabase client with common table/query patterns."""
    client = MagicMock()

    def _table(name):
        table = MagicMock()
        table.select.return_value = table
        table.insert.return_value = table
        table.update.return_value = table
        table.delete.return_value = table
        table.eq.return_value = table
        table.neq.return_value = table
        table.in_.return_value = table
        table.not_.return_value = table
        table.is_.return_value = table
        table.gt.return_value = table
        table.lt.return_value = table
        table.lte.return_value = table
        table.gte.return_value = table
        table.or_.return_value = table
        table.order.return_value = table
        table.range.return_value = table
        table.limit.return_value = table
        table.maybe_single.return_value = table

        # Default execute returns empty
        result = MagicMock()
        result.data = []
        result.count = 0
        table.execute.return_value = result

        return table

    client.table = _table
    return client


@pytest.fixture
def client(user_profile, mock_supabase):
    """FastAPI test client with auth and supabase mocked."""
    from app.api.deps import get_current_user, get_supabase_admin

    app.dependency_overrides[get_current_user] = lambda: user_profile
    app.dependency_overrides[get_supabase_admin] = lambda: mock_supabase

    with TestClient(app) as c:
        yield c

    app.dependency_overrides.clear()
