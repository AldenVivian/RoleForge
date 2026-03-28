# RoleForge

AI-powered job search copilot for the Indian market. Core differentiator: Referral & Warm-Introduction Engine.

## Tech Stack

- **Frontend**: Next.js 15 (App Router), TypeScript, Tailwind CSS v4, shadcn/ui
- **Backend**: Python 3.12+, FastAPI (async), Pydantic v2
- **Database**: Supabase (PostgreSQL + pgvector + Auth + Storage + RLS)
- **Task Queue**: Celery + Redis
- **Scraping**: Playwright + BeautifulSoup
- **AI**: Provider-agnostic abstraction (Claude / OpenAI)

## Project Rules

Detailed rules live in `.claude/rules/`. Apply them based on context:

| Rule File | When to Apply |
|-----------|--------------|
| `frontend.md` | Any work in `frontend/` — components, pages, hooks, types, styling, data fetching |
| `backend.md` | Any work in `backend/` — routes, services, models, scrapers, workers |
| `database.md` | Schema changes, migrations in `supabase/`, RLS policies, queries, indexes |
| `architecture.md` | System design decisions, new features, cross-layer integration, API contracts |
| `infrastructure.md` | Docker, env vars, deployment, CI/CD, Supabase setup, local dev stack |
| `plan.md` | Implementation order, phase scope, what to build next, feature prioritization |
| `userexperience.md` | UI/UX decisions, component design, layouts, accessibility, mobile patterns, India-specific UX |

When working across layers (e.g., adding a new feature end-to-end), consult all relevant rule files.

## Key Conventions

- **Salary**: always in LPA (Lakhs Per Annum), stored as `DECIMAL`
- **Company names**: always normalize via `company_normalizer` for cross-table matching
- **Auth**: Supabase JWT — frontend sends `Authorization: Bearer <token>`, backend validates via `get_current_user` dependency
- **RLS**: every table must have Row Level Security enabled — non-negotiable
- **Indian context**: "Fresher" (not "entry-level"), LPA (not USD), CTC breakups, WhatsApp as primary share channel, IST timezone for user-facing times
- **File naming**: `kebab-case.tsx` for components, `snake_case.py` for Python
- **No mass auto-apply**: we optimize for quality applications and referral-driven interviews, not volume

## Running Locally

```bash
# Backend + Redis + Celery
docker-compose up

# Frontend (separate terminal)
cd frontend && npm run dev
```

## Adding a Feature (Checklist)

1. **Database** — migration in `supabase/migrations/`, apply with `supabase db push`
2. **Backend** — Pydantic models → service → route → register in `main.py`
3. **Frontend** — types → hook (TanStack Query) → page/component
4. **Test** — verify end-to-end in browser
