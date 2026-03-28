# Infrastructure Rules — RoleForge

## Local Development Stack
```
┌──────────────┐    ┌──────────────┐    ┌──────────────┐
│  Next.js Dev │───>│  FastAPI Dev  │───>│   Supabase   │
│  localhost:3000│   │  localhost:8000│   │   (Cloud)    │
└──────────────┘    └──────────────┘    └──────────────┘
                           │
                    ┌──────┴───────┐
                    │    Redis     │
                    │  localhost:6379│
                    └──────┬───────┘
                           │
                    ┌──────┴───────┐
                    │ Celery Worker│
                    │  (background)│
                    └──────────────┘
```

## Docker Compose
- `docker-compose.yml` defines: backend (FastAPI + Uvicorn), redis, celery-worker, celery-beat.
- Frontend runs outside Docker during development (`npm run dev`) for fast HMR.
- Supabase is cloud-hosted (not local) — use `supabase.co` project for all environments.

### Services
| Service | Image / Build | Port | Purpose |
|---------|--------------|------|---------|
| backend | `./backend` Dockerfile | 8000 | FastAPI API server |
| redis | `redis:7-alpine` | 6379 | Celery broker + result backend |
| celery-worker | `./backend` Dockerfile | — | Background task execution |
| celery-beat | `./backend` Dockerfile | — | Scheduled task scheduler |

### Docker Rules
- Use multi-stage builds for backend Dockerfile (builder + runtime).
- Pin base image versions (`python:3.12-slim`, not `python:latest`).
- Install Playwright browsers in Dockerfile for scraping workers.
- Use `.dockerignore` to exclude: `.git`, `__pycache__`, `.env`, `node_modules`, `.next`.
- Health checks on all services.
- Restart policy: `unless-stopped` for all services.

## Environment Variables

### Required Variables
```bash
# Supabase
SUPABASE_URL=                    # https://your-project.supabase.co
SUPABASE_ANON_KEY=               # Public anon key (used by frontend + backend for user-scoped ops)
SUPABASE_SERVICE_ROLE_KEY=       # Secret service key (backend only, for admin ops)

# AI Provider
AI_PROVIDER=claude               # 'claude' or 'openai'
ANTHROPIC_API_KEY=               # Required if AI_PROVIDER=claude
OPENAI_API_KEY=                  # Required if AI_PROVIDER=openai

# Redis
REDIS_URL=redis://redis:6379/0  # Docker service name, not localhost

# App
BACKEND_URL=http://localhost:8000
NEXT_PUBLIC_BACKEND_URL=http://localhost:8000   # Frontend needs this (NEXT_PUBLIC_ prefix)
NEXT_PUBLIC_SUPABASE_URL=                       # Same as SUPABASE_URL
NEXT_PUBLIC_SUPABASE_ANON_KEY=                  # Same as SUPABASE_ANON_KEY
CORS_ORIGINS=http://localhost:3000
```

### Variable Rules
- Never commit `.env` files. Use `.env.example` with empty values as documentation.
- Frontend variables that need browser access MUST have `NEXT_PUBLIC_` prefix.
- Backend secrets (SERVICE_ROLE_KEY, API keys) must NEVER have `NEXT_PUBLIC_` prefix.
- Docker Compose passes env vars via `env_file: .env` directive.

## Supabase Setup

### Project Configuration
1. Create project at [supabase.com](https://supabase.com)
2. Enable extensions: `pgvector`, `pg_trgm`
3. Configure Auth providers:
   - Email/Password (enabled by default)
   - LinkedIn OIDC (Settings > Auth > Providers > LinkedIn)
4. Create storage bucket: `resumes` (private)
5. Apply migrations: `supabase db push`

### Auth Provider Setup (LinkedIn)
1. Create LinkedIn App at [LinkedIn Developer Portal](https://developer.linkedin.com)
2. Enable "Sign In with LinkedIn using OpenID Connect" product
3. Set redirect URI: `https://<project-ref>.supabase.co/auth/v1/callback`
4. Copy Client ID + Client Secret to Supabase Auth settings

### Storage Policies
```sql
-- Users can upload to their own folder
CREATE POLICY "Users upload own resumes" ON storage.objects
    FOR INSERT WITH CHECK (bucket_id = 'resumes' AND auth.uid()::text = (storage.foldername(name))[1]);

-- Users can read their own files
CREATE POLICY "Users read own resumes" ON storage.objects
    FOR SELECT USING (bucket_id = 'resumes' AND auth.uid()::text = (storage.foldername(name))[1]);
```

## Networking & CORS
- Backend CORS allows: `CORS_ORIGINS` env var (default: `http://localhost:3000`).
- All frontend → backend calls include `Authorization: Bearer <supabase_jwt>` header.
- Backend validates JWT against Supabase on every authenticated request.
- No API gateway in MVP — frontend calls backend directly.

## Logging & Monitoring
- Backend: structured JSON logging via `structlog` or Python `logging` with JSON formatter.
- Log levels: DEBUG (local only), INFO (requests, task execution), WARNING (retries, rate limits), ERROR (failures).
- Celery tasks: log start, completion, and failure for every task.
- Scraper logs: include source, pages scraped, items found, errors.
- No PII in logs (no emails, names, or tokens).

## Security Rules
- HTTPS everywhere in production (handled by deployment platform).
- Supabase service role key: backend only, never exposed to frontend or logs.
- API keys: loaded from env vars, never hardcoded.
- Rate limiting: apply to public endpoints (auth, job search). Use FastAPI middleware or deployment-level (Vercel/Railway).
- CORS: strict origin list, no wildcards in production.
- File uploads: validate type (PDF/DOCX only) and size (10MB max) before storing.
- LinkedIn credentials (for Voyager sync): encrypt at rest if stored. Prefer not storing.

## Deployment (Future — Design for Now)

### Target Architecture (Production)
```
┌──────────────┐    ┌──────────────┐    ┌──────────────┐
│   Vercel      │───>│   Railway     │───>│   Supabase   │
│  (Frontend)   │    │  (Backend)    │    │  (Database)   │
│  Next.js SSR  │    │  FastAPI      │    │  PostgreSQL   │
│               │    │  + Celery     │    │  + pgvector   │
│               │    │  + Redis      │    │  + Auth       │
│               │    │               │    │  + Storage    │
└──────────────┘    └──────────────┘    └──────────────┘
```

### Design-for-Deploy Principles
- Backend is a single Docker image — runs as API server, Celery worker, or Celery beat via different entrypoint commands.
- All config via env vars — no environment-specific code paths.
- Database migrations applied via CI or `supabase db push` — not at app startup.
- Static assets (if any) served by Next.js / Vercel — backend serves only API responses.
- Health check endpoint: `GET /health` returns `{"status": "ok"}`.

## Development Workflow

### Starting the Stack
```bash
# Terminal 1: Backend + Redis + Celery
docker-compose up

# Terminal 2: Frontend
cd frontend && npm run dev
```

### Adding a New Feature (Checklist)
1. Database: Add migration in `supabase/migrations/`, apply with `supabase db push`
2. Backend: Add Pydantic models → service → route → register route in main.py
3. Frontend: Add types → hook → page/component
4. Test: Verify end-to-end in browser

### Common Commands
```bash
# Backend
cd backend && pip install -r requirements.txt          # Install deps
cd backend && uvicorn app.main:app --reload            # Run dev server
cd backend && celery -A celery_worker worker --loglevel=info  # Run worker
cd backend && pytest                                    # Run tests

# Frontend
cd frontend && npm install                              # Install deps
cd frontend && npm run dev                              # Run dev server
cd frontend && npx shadcn@latest add button             # Add shadcn component
cd frontend && npm run build                            # Production build
cd frontend && npm run lint                             # Lint check

# Supabase
supabase db push                                        # Apply migrations
supabase db reset                                       # Reset + reapply all migrations
supabase gen types typescript --local > frontend/src/types/supabase.ts  # Generate types
```

## Git & CI Conventions
- Branch naming: `feature/<name>`, `fix/<name>`, `chore/<name>`.
- Commit messages: conventional commits (`feat:`, `fix:`, `chore:`, `docs:`).
- PR required for `main` branch — no direct pushes.
- CI pipeline (future): lint → type check → test → build → deploy.
