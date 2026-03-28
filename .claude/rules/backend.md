# Backend Rules — RoleForge

## Stack
- **Framework**: FastAPI (async)
- **Language**: Python 3.12+
- **Validation**: Pydantic v2 (BaseModel for schemas, BaseSettings for config)
- **Database**: Supabase (PostgreSQL) via `supabase-py` client
- **AI**: Provider-agnostic abstraction (`services/ai/base.py`)
- **Task Queue**: Celery + Redis for background jobs
- **Scraping**: Playwright (JS-rendered pages) + BeautifulSoup (static HTML)

## Project Structure
```
backend/
├── app/
│   ├── main.py                 # FastAPI app, CORS, lifespan, router includes
│   ├── config.py               # pydantic-settings: all env vars
│   ├── api/
│   │   ├── deps.py             # Dependency injection (get_current_user, get_supabase, get_ai_provider)
│   │   └── routes/
│   │       ├── profile.py
│   │       ├── jobs.py
│   │       ├── referrals.py
│   │       ├── referral_messages.py
│   │       ├── referrer_community.py
│   │       ├── applications.py
│   │       ├── coach.py
│   │       ├── companies.py
│   │       └── salary.py
│   ├── models/                 # Pydantic request/response schemas
│   │   ├── user.py
│   │   ├── job.py
│   │   ├── referral.py
│   │   ├── application.py
│   │   ├── company.py
│   │   └── chat.py
│   ├── services/               # Business logic (no HTTP concerns)
│   │   ├── ai/
│   │   │   ├── base.py         # AIProvider ABC
│   │   │   ├── claude.py
│   │   │   ├── openai_provider.py
│   │   │   ├── factory.py
│   │   │   └── prompts/        # Prompt templates per domain
│   │   ├── linkedin_service.py
│   │   ├── warmth_scoring.py
│   │   ├── referral_message_service.py
│   │   ├── referral_tracking_service.py
│   │   ├── matching.py
│   │   ├── ats_scorer.py
│   │   ├── resume.py
│   │   ├── coach.py
│   │   ├── company_normalizer.py
│   │   ├── job_normalizer.py
│   │   └── ctc_calculator.py
│   ├── scrapers/
│   │   ├── base.py
│   │   ├── naukri.py
│   │   ├── linkedin.py
│   │   ├── glassdoor.py
│   │   ├── fishbowl.py
│   │   └── scheduler.py
│   ├── workers/
│   │   ├── referral_followups.py
│   │   └── embedding_generator.py
│   └── db/
│       └── supabase.py         # Supabase client singleton
├── requirements.txt
├── Dockerfile
└── celery_worker.py
```

## Conventions

### Code Style
- Python 3.12+ features allowed (type hints, match statements, `|` union syntax).
- Type hints on all function signatures. Use Pydantic models for complex types.
- Async everywhere — all route handlers and service methods are `async def`.
- Use `from __future__ import annotations` for forward references.

### API Routes
- Routes define HTTP interface only — no business logic in route handlers.
- Route handlers call service functions, which contain the actual logic.
- All routes return Pydantic response models (never raw dicts).
- Use FastAPI's `Depends()` for dependency injection (auth, DB, AI provider).
- Consistent error responses: raise `HTTPException` with appropriate status codes.
- Pagination: all list endpoints accept `skip` and `limit` query params, return `{items: [], total: int}`.

```python
# Pattern for route handlers
@router.get("/jobs", response_model=PaginatedResponse[JobResponse])
async def list_jobs(
    skip: int = 0,
    limit: int = 20,
    user: User = Depends(get_current_user),
    supabase = Depends(get_supabase),
):
    return await job_service.list_jobs(supabase, skip=skip, limit=limit)
```

### Pydantic Models
- Located in `models/` directory, organized by domain.
- Separate models for Create, Update, and Response operations.
- Use `model_config = ConfigDict(from_attributes=True)` when mapping from DB rows.
- Naming: `<Entity>Create`, `<Entity>Update`, `<Entity>Response`.

```python
class JobResponse(BaseModel):
    id: UUID
    title: str
    company_name: str
    salary_min_lpa: Decimal | None
    salary_max_lpa: Decimal | None
    # ...
```

### Services
- Located in `services/` directory. Pure business logic — no HTTP, no FastAPI.
- Services receive the Supabase client as a parameter (injected by routes).
- Services are stateless — no instance state, use module-level functions or classes with injected deps.
- AI service calls go through the provider abstraction (`services/ai/base.py`).

### Authentication
- JWT validation via Supabase. Frontend sends `Authorization: Bearer <token>`.
- `get_current_user` dependency extracts and validates the JWT, returns user profile.
- All authenticated routes use `user: User = Depends(get_current_user)`.
- Service role key used only for admin operations (scraper writes, background jobs).

```python
# app/api/deps.py
async def get_current_user(
    authorization: str = Header(...),
    supabase = Depends(get_supabase),
) -> UserProfile:
    token = authorization.replace("Bearer ", "")
    user = supabase.auth.get_user(token)
    if not user:
        raise HTTPException(status_code=401, detail="Invalid token")
    # Fetch profile from profiles table
    ...
```

### AI Provider Abstraction
- All AI calls go through `AIProvider` ABC in `services/ai/base.py`.
- Implementations: `claude.py` (anthropic SDK), `openai_provider.py` (openai SDK).
- Factory function `get_ai_provider()` selects based on `AI_PROVIDER` env var.
- Prompt templates live in `services/ai/prompts/` — one file per domain.
- Never hardcode model names — use config settings.

### Scrapers
- Inherit from `BaseScraper` ABC which provides: rate limiting, retry with backoff, proxy rotation, error logging.
- Each scraper is a Celery task registered in `scheduler.py`.
- Scrapers normalize data before storing (company names, salary formats, etc.).
- Always store `source` and `source_url` for traceability.
- Respect robots.txt and rate limits. Default: 1 request per 2 seconds.

### Background Workers
- Celery for task queue, Redis as broker.
- Tasks are idempotent — safe to retry on failure.
- Use Celery beat for scheduled tasks (scraping, follow-ups, freshness decay).
- Log all task executions with structured logging.

### Error Handling
- Use `HTTPException` for expected errors (400, 401, 403, 404).
- Use a global exception handler for unexpected errors (500) — log full traceback.
- Service functions raise domain-specific exceptions, routes translate to HTTP errors.
- Never expose internal error details to the client in production.

### Configuration
- All config via environment variables, loaded through `pydantic-settings`.
- `.env` file for local development (never committed).
- `.env.example` documents all required variables.
- No hardcoded URLs, keys, or secrets anywhere in code.

```python
# app/config.py
from pydantic_settings import BaseSettings

class Settings(BaseSettings):
    SUPABASE_URL: str
    SUPABASE_ANON_KEY: str
    SUPABASE_SERVICE_ROLE_KEY: str
    AI_PROVIDER: str = "claude"
    ANTHROPIC_API_KEY: str = ""
    OPENAI_API_KEY: str = ""
    REDIS_URL: str = "redis://localhost:6379/0"
    CORS_ORIGINS: list[str] = ["http://localhost:3000"]

    model_config = ConfigDict(env_file=".env")

settings = Settings()
```

### Indian Market Specifics
- Salary stored and returned in LPA (Decimal). Never USD.
- CTC breakup follows Indian structure: basic, HRA, PF, gratuity, bonus, stocks.
- Company normalization handles Indian suffixes: "Pvt Ltd", "Private Limited", "Technologies", "Solutions India".
- Time zones: use IST (Asia/Kolkata) for user-facing times (follow-up reminders, scraper schedules).

### Testing
- pytest + pytest-asyncio for async tests.
- Test services independently from routes.
- Use fixtures for Supabase client mocking.
- Test files in `tests/` directory, mirroring `app/` structure.
