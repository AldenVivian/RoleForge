# RoleForge

AI-powered job search copilot for the Indian market. Core differentiator: **Referral & Warm-Introduction Engine** — because cold applications convert at <3%, while referrals are 15x more likely to result in a hire.

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | Next.js 15 (App Router), TypeScript, Tailwind CSS v4, shadcn/ui |
| Backend | Python 3.12+, FastAPI (async), Pydantic v2 |
| Database | Supabase (PostgreSQL + pgvector + Auth + Storage + RLS) |
| Task Queue | Celery + Redis |
| Job Data | Greenhouse, Remotive, JSearch, Adzuna (API-based aggregation) |
| Chrome Extension | Manifest V3, TypeScript, esbuild (LinkedIn connection sync) |
| AI | Provider-agnostic abstraction (Claude / OpenAI) |

## Project Structure

```
RoleForge/
├── frontend/            # Next.js 15 application
├── backend/             # FastAPI application
├── chrome-extension/    # LinkedIn connection sync extension
├── supabase/            # Database migrations
├── research/            # Research docs
└── docker-compose.yml   # Backend + Redis + Celery
```

---

## Prerequisites

- **Node.js** 20+
- **Python** 3.11+
- **Docker** & Docker Compose
- A [Supabase](https://supabase.com) project with `pgvector` and `pg_trgm` extensions enabled

---

## Quick Start

### 1. Clone and set up environment variables

```bash
git clone <repo-url> && cd RoleForge
```

Create environment files from the template:

```bash
# Backend
cp .env.example backend/.env

# Frontend
cp .env.example frontend/.env.local
```

Edit both files with your credentials:

| Variable | Where to get it | Used by |
|----------|----------------|---------|
| `SUPABASE_URL` | Supabase Dashboard > Settings > API | Backend + Frontend |
| `SUPABASE_ANON_KEY` | Supabase Dashboard > Settings > API | Backend + Frontend |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase Dashboard > Settings > API | Backend only |
| `NEXT_PUBLIC_SUPABASE_URL` | Same as `SUPABASE_URL` | Frontend only |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Same as `SUPABASE_ANON_KEY` | Frontend only |
| `NEXT_PUBLIC_BACKEND_URL` | `http://localhost:8000` for local | Frontend only |
| `AI_PROVIDER` | `claude` or `openai` | Backend |
| `ANTHROPIC_API_KEY` | https://console.anthropic.com | Backend (if using Claude) |
| `OPENAI_API_KEY` | https://platform.openai.com | Backend (if using OpenAI) |
| `RAPIDAPI_KEY` | https://rapidapi.com/letscrape-6bRBa3QguO5/api/jsearch | Backend (optional) |
| `ADZUNA_APP_ID` | https://developer.adzuna.com | Backend (optional) |
| `ADZUNA_APP_KEY` | https://developer.adzuna.com | Backend (optional) |

### 2. Set up the database

Apply all migrations to your Supabase project:

```bash
# Install Supabase CLI if you haven't: npm i -g supabase
supabase link --project-ref <your-project-ref>
supabase db push
```

Enable required extensions in Supabase Dashboard > Database > Extensions:
- `pgvector` (semantic search)
- `pg_trgm` (fuzzy text search)

### 3. Start the backend

**Option A: With Docker (recommended)**

```bash
docker-compose up
```

This starts:
- FastAPI server on `http://localhost:8000`
- Redis on `localhost:6379`
- Celery worker (background tasks)
- Celery beat (scheduled scraping)

**Option B: Without Docker (manual)**

```bash
# Terminal 1: Redis (install via your package manager or use Docker for just Redis)
docker run -d -p 6379:6379 redis:7-alpine

# Terminal 2: Backend API
cd backend
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000

# Terminal 3: Celery worker (for background jobs)
cd backend
celery -A celery_worker worker --loglevel=info

# Terminal 4: Celery beat (for scheduled scraping)
cd backend
celery -A celery_worker beat --loglevel=info
```

### 4. Start the frontend

```bash
cd frontend
npm install
npm run dev
```

Opens on `http://localhost:3000`.

### 5. Verify everything works

- Backend health check: http://localhost:8000/health (should return `{"status": "ok"}`)
- Frontend: http://localhost:3000 (landing page)
- Sign up with email/password or LinkedIn OAuth
- Navigate to `/jobs` to see job listings

---

## Job Scraping

RoleForge aggregates jobs from multiple sources. Two sources work out-of-the-box with no API keys:

| Source | API Key | Coverage | Jobs/Run |
|--------|---------|----------|----------|
| **Remotive** | None needed | Remote tech jobs worldwide | ~20-50 |
| **Greenhouse** | None needed | Top tech companies (Razorpay, CRED, Stripe, Postman, etc.) | ~400+ |
| **JSearch** | `RAPIDAPI_KEY` | Aggregates LinkedIn, Indeed, Glassdoor | ~200+ |
| **Adzuna** | `ADZUNA_APP_ID` + `ADZUNA_APP_KEY` | India job aggregator | ~100+ |
| Naukri | None (direct scrape) | India's largest job board | Blocked by bot detection |
| LinkedIn | None (direct scrape) | LinkedIn India | May be blocked |

### Run scrapers manually

```bash
cd backend

# Run all free scrapers (Remotive + Greenhouse, no API keys needed)
python test_scraper.py

# Run a specific scraper
python test_scraper.py remotive
python test_scraper.py greenhouse
python test_scraper.py jsearch        # needs RAPIDAPI_KEY in .env
python test_scraper.py adzuna         # needs ADZUNA_APP_ID + ADZUNA_APP_KEY in .env

# Run all configured scrapers
python test_scraper.py all
```

### Scheduled scraping (via Celery beat)

When running with `docker-compose up` or Celery beat, scrapers run automatically:

| Source | Schedule |
|--------|----------|
| Remotive | Every 6 hours |
| Greenhouse | Every 12 hours |
| JSearch | Every 6 hours (if key configured) |
| Adzuna | Every 6 hours (if key configured) |
| Naukri | Every 6 hours (fallback) |
| LinkedIn | Every 6 hours (fallback) |

---

## Chrome Extension (LinkedIn Connection Sync)

The Chrome extension syncs your LinkedIn connections to RoleForge for referral path discovery. It reads the connections page DOM when the user navigates to it — no API calls to LinkedIn, no TOS violations.

### Build the extension

```bash
cd chrome-extension
npm install
npm run build       # Production build
# or
npm run dev         # Watch mode for development
```

### Load in Chrome

1. Open `chrome://extensions/`
2. Enable **Developer mode** (top-right toggle)
3. Click **Load unpacked**
4. Select the `chrome-extension/dist/` folder
5. The RoleForge extension icon appears in your toolbar

### Use the extension

1. Click the extension icon > **Sign in** with your RoleForge email/password
2. Navigate to https://www.linkedin.com/mynetwork/invite-connect/connections/
3. The RoleForge overlay appears in the bottom-right corner
4. Click **Start Sync** — the extension auto-scrolls through your connections and uploads them to RoleForge in batches
5. View synced connections in RoleForge at `/referrals/connections`

### How it works

- **Content script** runs only on the LinkedIn connections page
- Uses structural DOM patterns (not CSS class names) to detect connection cards
- Auto-scrolls with human-like timing (random delays, distance variance, periodic pauses)
- Uploads connections in batches to the backend via the background service worker
- Shadow DOM overlay isolates the UI from LinkedIn's styles

---

## Key Features

### Referral & Warm-Introduction Engine
- Import LinkedIn connections (CSV upload or Chrome extension)
- Referral path discovery per company/job (1st-degree, 2nd-degree, community referrers)
- Warmth scoring algorithm (0-100: alumni match, department, tenure, shared background)
- AI-generated personalized referral messages (6 templates for different scenarios)
- Channel-aware formatting (LinkedIn DM, Email, WhatsApp)
- Referral pipeline tracking (Kanban: identified > drafted > sent > responded > referred > interview)
- Follow-up reminders (7-day gentle, 14-day final)

### Job Aggregation
- Multi-source scraping with automatic deduplication
- Company name normalization (handles Indian suffixes, abbreviations, aliases)
- Freshness scoring (recently posted jobs ranked higher)
- Salary always displayed in LPA (Lakhs Per Annum)

### AI Matching & ATS Score
- Skill similarity scoring via pgvector embeddings
- Match score (0-100) with strengths/gaps breakdown
- ATS compatibility score per job with actionable improvement suggestions
- Hiring probability score combining match + referral warmth + company responsiveness

### CTC Calculator
- Convert CTC to estimated monthly in-hand salary
- Accounts for Basic, HRA, PF, Gratuity, Professional Tax, Income Tax
- City-aware (metro vs non-metro HRA rates)
- New vs Old tax regime support

### AI Career Coach
- Chat-based AI assistant with streaming responses
- Context-aware: interview prep, salary negotiation, resume review
- Indian market context built into system prompts

### Referrer Community
- Users opt-in as referrers for their company
- Job seekers get matched to willing referrers
- Accept/decline incoming referral requests

---

## API Endpoints

Backend API is available at `http://localhost:8000/api/v1/`. All endpoints (except health check) require authentication via `Authorization: Bearer <supabase-jwt>` header.

| Group | Endpoints |
|-------|-----------|
| **Health** | `GET /health` |
| **Profile** | `GET/PUT /api/v1/profile`, `POST /api/v1/profile/resume`, `POST /api/v1/profile/sync-linkedin` |
| **Jobs** | `GET /api/v1/jobs`, `GET /api/v1/jobs/{id}`, `GET /api/v1/jobs/fresher`, `POST /api/v1/jobs/match`, `GET /api/v1/jobs/{id}/ats-score`, `GET /api/v1/jobs/{id}/hiring-probability`, `POST /api/v1/jobs/prioritized` |
| **Referrals** | `POST /api/v1/referrals/connections/import/csv`, `POST /api/v1/referrals/connections/import/extension`, `GET /api/v1/referrals/connections`, `GET /api/v1/referrals/discover/{company}`, `POST /api/v1/referrals/requests` |
| **Messages** | `POST /api/v1/referrals/messages/generate`, `PUT /api/v1/referrals/messages/{id}`, `POST /api/v1/referrals/messages/{id}/regenerate` |
| **Community** | `POST /api/v1/referrals/referrer-profile`, `GET /api/v1/referrals/referrer-profile`, referrer request management |
| **Applications** | `POST /api/v1/applications`, `GET /api/v1/applications`, `PUT /api/v1/applications/{id}` |
| **Coach** | `POST /api/v1/coach/chat` (SSE streaming), `GET /api/v1/coach/sessions` |
| **Companies** | `GET /api/v1/companies/{slug}/insights` |
| **Salary** | `GET /api/v1/salary/ctc-breakup` |
| **Analytics** | `GET /api/v1/analytics/dashboard`, `GET /api/v1/analytics/referral-funnel` |
| **Auth (Extension)** | `POST /api/v1/auth/extension-login`, `POST /api/v1/auth/extension-refresh` |

---

## Common Commands

```bash
# Backend
cd backend && pip install -r requirements.txt       # Install dependencies
cd backend && uvicorn app.main:app --reload          # Run dev server
cd backend && python test_scraper.py                 # Test free scrapers
cd backend && pytest                                 # Run tests

# Frontend
cd frontend && npm install                           # Install dependencies
cd frontend && npm run dev                           # Run dev server
cd frontend && npm run build                         # Production build
cd frontend && npm run lint                          # Lint check
cd frontend && npx shadcn@latest add <component>     # Add shadcn component

# Chrome Extension
cd chrome-extension && npm install                   # Install dependencies
cd chrome-extension && npm run build                 # Build for Chrome
cd chrome-extension && npm run dev                   # Watch mode

# Database
supabase db push                                     # Apply migrations
supabase db reset                                    # Reset + reapply all migrations

# Docker
docker-compose up                                    # Start backend stack
docker-compose up -d                                 # Start in background
docker-compose down                                  # Stop all services
docker-compose logs -f backend                       # Follow backend logs
docker-compose logs -f celery-worker                 # Follow worker logs
```

---

## Troubleshooting

### Backend won't start
- Check `backend/.env` has all required Supabase credentials
- Ensure Redis is running (`docker run -d -p 6379:6379 redis:7-alpine`)
- Check port 8000 is free: `lsof -i :8000` or `netstat -ano | findstr 8000`

### Frontend auth not working
- Verify `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` in `frontend/.env.local`
- Check Supabase Dashboard > Auth > URL Configuration has `http://localhost:3000` as a redirect URL

### LinkedIn OAuth
- Set up a LinkedIn App at https://developer.linkedin.com
- Enable "Sign In with LinkedIn using OpenID Connect"
- Add redirect URI: `https://<project-ref>.supabase.co/auth/v1/callback`
- Configure Client ID + Secret in Supabase Dashboard > Auth > Providers > LinkedIn

### Scrapers returning 0 jobs
- `remotive` and `greenhouse` work without API keys — run `python test_scraper.py` first
- For JSearch: sign up at RapidAPI and add `RAPIDAPI_KEY` to `backend/.env`
- For Adzuna: sign up at developer.adzuna.com and add `ADZUNA_APP_ID` + `ADZUNA_APP_KEY`
- Naukri/LinkedIn direct scraping may be blocked — use API-based sources instead

### Chrome extension not detecting connections
- Ensure you're on `https://www.linkedin.com/mynetwork/invite-connect/connections/`
- Reload the extension in `chrome://extensions/` after rebuilding
- Check the browser console for `[RoleForge]` log messages
- If LinkedIn changed their DOM structure, the CSV import at `/referrals/connections/import` is a reliable fallback

### Database migration errors
- Ensure `pgvector` extension is enabled in Supabase Dashboard > Database > Extensions
- Run `supabase db reset` to reapply all migrations from scratch
- Check Supabase Dashboard > SQL Editor for manual debugging

---

## License

Private — all rights reserved.
