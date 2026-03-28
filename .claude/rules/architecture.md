# RoleForge — System Architecture

## Tech Stack

| Layer | Technology | Why |
|-------|-----------|-----|
| Frontend | Next.js 15 (App Router) + TypeScript | SSR/SSG, App Router for layouts, React Server Components |
| Styling | Tailwind CSS + shadcn/ui | Rapid UI development, consistent design system |
| Backend | Python + FastAPI | Async, fast, great for AI integrations + scraping |
| Database | Supabase (PostgreSQL) | Managed Postgres + Auth + Storage + Realtime + RLS |
| Vector Search | pgvector (Supabase extension) | Semantic matching without a separate vector DB |
| AI Layer | Provider-agnostic (Claude / OpenAI / Gemini) | Swap providers without code changes |
| Scraping | Playwright + BeautifulSoup | JS-rendered pages (Naukri) + static HTML parsing |
| Task Queue | Celery + Redis | Background scraping, follow-up reminders, embedding generation |
| Containerization | Docker + Docker Compose | Consistent dev environment, deploy-ready |

---

## Project Structure

```
RoleForge/
├── frontend/                          # Next.js 15 application
│   ├── src/
│   │   ├── app/                       # App Router
│   │   │   ├── (auth)/               # Public auth pages
│   │   │   │   ├── login/page.tsx
│   │   │   │   └── signup/page.tsx
│   │   │   ├── (dashboard)/           # Authenticated pages
│   │   │   │   ├── layout.tsx         # Sidebar + Header + auth guard
│   │   │   │   ├── dashboard/page.tsx # Main dashboard
│   │   │   │   ├── jobs/
│   │   │   │   │   ├── page.tsx       # Job listings with filters
│   │   │   │   │   └── [id]/page.tsx  # Job detail + referral paths + ATS score
│   │   │   │   ├── referrals/
│   │   │   │   │   ├── page.tsx       # Referral pipeline dashboard
│   │   │   │   │   ├── discover/page.tsx
│   │   │   │   │   ├── connections/
│   │   │   │   │   │   ├── page.tsx   # Manage connections
│   │   │   │   │   │   └── import/page.tsx
│   │   │   │   │   ├── community/
│   │   │   │   │   │   ├── page.tsx   # Browse referrers
│   │   │   │   │   │   └── opt-in/page.tsx
│   │   │   │   │   └── requests/
│   │   │   │   │       └── [id]/page.tsx  # Request detail + message composer
│   │   │   │   ├── applications/page.tsx  # Unified CRM pipeline
│   │   │   │   ├── coach/page.tsx     # AI career coach chat
│   │   │   │   ├── companies/
│   │   │   │   │   └── [slug]/page.tsx
│   │   │   │   └── profile/page.tsx
│   │   │   ├── layout.tsx             # Root layout
│   │   │   └── page.tsx               # Landing page
│   │   ├── components/
│   │   │   ├── ui/                    # shadcn/ui primitives
│   │   │   ├── layout/               # Sidebar, Header, Footer
│   │   │   ├── jobs/                  # JobCard, JobFilters, MatchScore, ATSScore, SalaryDisplay, CTCCalculator
│   │   │   ├── referrals/            # DiscoveryPanel, WarmthBadge, MessageComposer, Pipeline, ImportWizard
│   │   │   ├── applications/          # ApplicationPipeline
│   │   │   ├── chat/                  # ChatWindow, ChatMessage, ContextPicker
│   │   │   ├── companies/             # CompanyCard, InterviewExperiences, SalaryBenchmark
│   │   │   └── profile/              # ResumeUpload, SkillTags
│   │   ├── lib/
│   │   │   ├── supabase/
│   │   │   │   ├── client.ts          # createBrowserClient()
│   │   │   │   └── server.ts          # createServerClient() for SSR
│   │   │   ├── api.ts                 # Typed fetch wrapper for backend
│   │   │   └── utils.ts
│   │   ├── hooks/
│   │   │   ├── use-referrals.ts       # TanStack Query hooks for referral endpoints
│   │   │   ├── use-jobs.ts
│   │   │   ├── use-applications.ts
│   │   │   └── use-coach.ts
│   │   └── types/
│   │       ├── referral.ts
│   │       ├── job.ts
│   │       ├── user.ts
│   │       └── company.ts
│   ├── middleware.ts                   # Supabase auth middleware
│   ├── next.config.ts
│   ├── tailwind.config.ts
│   ├── tsconfig.json
│   ├── package.json
│   └── Dockerfile
│
├── backend/                            # Python FastAPI application
│   ├── app/
│   │   ├── main.py                    # FastAPI app, CORS, lifespan events
│   │   ├── config.py                  # pydantic-settings: env vars
│   │   ├── api/
│   │   │   ├── deps.py               # Dependency injection (get_current_user, get_ai_provider, get_supabase)
│   │   │   └── routes/
│   │   │       ├── profile.py         # GET/PUT /profile, POST /profile/resume
│   │   │       ├── jobs.py            # GET /jobs, GET /jobs/{id}, POST /jobs/match, GET /jobs/{id}/ats-score
│   │   │       ├── referrals.py       # Connection import, discovery, tracking
│   │   │       ├── referral_messages.py   # AI message generate/edit/finalize
│   │   │       ├── referrer_community.py  # Opt-in, browse, accept/decline
│   │   │       ├── applications.py    # CRUD, status transitions, notes
│   │   │       ├── coach.py           # POST /coach/chat (SSE), GET /coach/sessions
│   │   │       ├── companies.py       # GET /companies/{slug}/insights
│   │   │       └── salary.py          # GET /salary/ctc-breakup
│   │   ├── models/                    # Pydantic request/response schemas
│   │   │   ├── user.py
│   │   │   ├── job.py
│   │   │   ├── referral.py            # Connections, requests, messages, referrer profiles
│   │   │   ├── application.py
│   │   │   ├── company.py
│   │   │   └── chat.py
│   │   ├── services/
│   │   │   ├── ai/
│   │   │   │   ├── base.py            # AIProvider ABC
│   │   │   │   ├── claude.py          # anthropic SDK
│   │   │   │   ├── openai_provider.py # openai SDK
│   │   │   │   ├── factory.py         # get_ai_provider(provider_name)
│   │   │   │   └── prompts/
│   │   │   │       ├── referral.py    # 6 referral message templates
│   │   │   │       ├── matching.py    # Job match analysis prompts
│   │   │   │       ├── resume.py      # Resume parsing/ATS prompts
│   │   │   │       └── coach.py       # Career coach system prompts
│   │   │   ├── linkedin_service.py    # CSV parsing, company normalization, Voyager sync
│   │   │   ├── warmth_scoring.py      # Warmth score algorithm
│   │   │   ├── referral_message_service.py  # Context assembly + AI message generation
│   │   │   ├── referral_tracking_service.py # State machine + follow-up scheduling
│   │   │   ├── matching.py            # Job matching engine (embeddings + rules)
│   │   │   ├── ats_scorer.py          # Resume vs JD scoring
│   │   │   ├── resume.py              # Resume parsing (PDF/DOCX → structured)
│   │   │   ├── coach.py               # Career coach orchestration
│   │   │   ├── company_normalizer.py  # Company name normalization (shared utility)
│   │   │   ├── job_normalizer.py      # JD parsing → standardized fields
│   │   │   └── ctc_calculator.py      # CTC → in-hand salary calculation
│   │   ├── scrapers/
│   │   │   ├── base.py                # BaseScraper ABC (rate limit, retry, proxy)
│   │   │   ├── naukri.py              # Naukri.com (Playwright)
│   │   │   ├── linkedin.py            # LinkedIn India
│   │   │   ├── glassdoor.py           # Glassdoor India
│   │   │   ├── fishbowl.py            # Fishbowl
│   │   │   └── scheduler.py           # Celery beat schedules
│   │   ├── workers/
│   │   │   ├── referral_followups.py  # Daily 9 AM IST: check overdue follow-ups
│   │   │   └── embedding_generator.py # Generate embeddings for new jobs
│   │   └── db/
│   │       └── supabase.py            # Supabase client singleton
│   ├── requirements.txt
│   ├── Dockerfile
│   └── celery_worker.py               # Celery worker + beat entrypoint
│
├── supabase/
│   └── migrations/                    # SQL migrations (versioned)
│       ├── 00001_profiles.sql
│       ├── 00002_jobs.sql
│       ├── 00003_referral_engine.sql
│       ├── 00004_applications.sql
│       ├── 00005_companies.sql
│       └── 00006_chat_sessions.sql
│
├── docker-compose.yml
├── .env.example
├── plan.md
├── architecture.md
└── README.md
```

---

## Database Schema

### Entity Relationship Overview

```
profiles ──────────< referral_connections
    │               (user imports their LinkedIn connections)
    │
    ├──────────────< referrer_profiles
    │               (user opts in as referrer at their company)
    │
    ├──────────────< referral_requests ──── message_drafts
    │               (user tracks referral attempts)
    │
    ├──────────────< applications
    │               (user tracks job applications)
    │
    ├──────────────< chat_sessions
    │               (AI career coach conversations)
    │
    └─ preferences ─> jobs (matching)
                       │
                       └──── companies (insights)
```

### profiles
```sql
CREATE TABLE profiles (
    id              UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    full_name       TEXT,
    email           TEXT,
    phone           TEXT,
    location_city   TEXT,                    -- "Bangalore", "Mumbai", etc.
    years_experience INTEGER DEFAULT 0,
    is_fresher      BOOLEAN DEFAULT false,
    skills          TEXT[] DEFAULT '{}',
    education       JSONB DEFAULT '[]',      -- [{degree, college, year, gpa}]
    work_experience JSONB DEFAULT '[]',      -- [{title, company, from, to, description}]
    resume_url      TEXT,                    -- Supabase Storage path
    resume_parsed   JSONB,                   -- AI-extracted structured data
    preferences     JSONB DEFAULT '{}',      -- {desired_role, min_salary_lpa, locations[], remote_ok, company_types[]}
    linkedin_profile_url TEXT,
    linkedin_connected   BOOLEAN DEFAULT false,
    connections_count    INTEGER DEFAULT 0,
    is_referrer     BOOLEAN DEFAULT false,
    created_at      TIMESTAMPTZ DEFAULT now(),
    updated_at      TIMESTAMPTZ DEFAULT now()
);
```

### jobs
```sql
CREATE TABLE jobs (
    id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title             TEXT NOT NULL,
    company_name      TEXT NOT NULL,
    company_normalized TEXT NOT NULL,         -- lowercase, stripped suffixes
    company_id        UUID REFERENCES companies(id),
    location          TEXT,
    is_remote         BOOLEAN DEFAULT false,
    salary_min_lpa    DECIMAL,               -- in LPA (Lakhs Per Annum)
    salary_max_lpa    DECIMAL,
    ctc_breakup       JSONB,                 -- {base, hra, bonus, stocks, pf}
    description       TEXT,
    requirements      TEXT[] DEFAULT '{}',
    skills_required   TEXT[] DEFAULT '{}',    -- normalized skill list
    experience_min    INTEGER,
    experience_max    INTEGER,
    source            TEXT NOT NULL,          -- 'naukri', 'linkedin', 'instahyre', 'career_page'
    source_url        TEXT,
    source_job_id     TEXT,                   -- original ID on source (for dedup)
    posted_at         TIMESTAMPTZ,
    scraped_at        TIMESTAMPTZ DEFAULT now(),
    freshness_score   DECIMAL DEFAULT 100,   -- decays over time
    is_active         BOOLEAN DEFAULT true,
    embedding         VECTOR(1536),           -- pgvector for semantic matching
    created_at        TIMESTAMPTZ DEFAULT now(),

    -- Deduplication: same job on multiple portals
    UNIQUE(title, company_normalized, location)  -- approximate dedup
);

CREATE INDEX idx_jobs_company ON jobs(company_normalized);
CREATE INDEX idx_jobs_location ON jobs(location);
CREATE INDEX idx_jobs_salary ON jobs(salary_min_lpa, salary_max_lpa);
CREATE INDEX idx_jobs_experience ON jobs(experience_min, experience_max);
CREATE INDEX idx_jobs_active ON jobs(is_active) WHERE is_active = true;
CREATE INDEX idx_jobs_embedding ON jobs USING ivfflat (embedding vector_cosine_ops);
```

### referral_connections
```sql
CREATE TABLE referral_connections (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id             UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    first_name          TEXT NOT NULL,
    last_name           TEXT NOT NULL,
    email               TEXT,
    linkedin_profile_url TEXT,
    current_company     TEXT,
    company_normalized  TEXT,                -- for matching against jobs table
    current_title       TEXT,
    connected_on        DATE,
    education           JSONB DEFAULT '[]',  -- [{institution, degree, year}]
    past_companies      TEXT[] DEFAULT '{}',
    location            TEXT,
    import_source       TEXT NOT NULL DEFAULT 'csv',  -- 'csv', 'voyager', 'manual'
    last_synced_at      TIMESTAMPTZ DEFAULT now(),
    created_at          TIMESTAMPTZ DEFAULT now(),

    UNIQUE(user_id, linkedin_profile_url)
);

CREATE INDEX idx_connections_user ON referral_connections(user_id);
CREATE INDEX idx_connections_company ON referral_connections(company_normalized);
CREATE INDEX idx_connections_user_company ON referral_connections(user_id, company_normalized);
CREATE INDEX idx_connections_search ON referral_connections
    USING GIN(to_tsvector('english',
        coalesce(first_name, '') || ' ' || coalesce(last_name, '') || ' ' || coalesce(current_company, '')));
```

### referrer_profiles
```sql
CREATE TABLE referrer_profiles (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id                 UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    company_name            TEXT NOT NULL,
    company_normalized      TEXT NOT NULL,
    job_title               TEXT,
    department              TEXT,
    display_name            TEXT NOT NULL,    -- first name + last initial
    bio                     TEXT,             -- "why I refer"
    alma_mater              TEXT,             -- for alumni matching
    is_active               BOOLEAN DEFAULT true,
    max_referrals_per_month INTEGER DEFAULT 5,
    referrals_this_month    INTEGER DEFAULT 0,
    preferred_roles         TEXT[] DEFAULT '{}',
    preferred_experience_min INTEGER DEFAULT 0,
    preferred_experience_max INTEGER DEFAULT 30,
    total_referrals_given   INTEGER DEFAULT 0,
    successful_referrals    INTEGER DEFAULT 0,
    created_at              TIMESTAMPTZ DEFAULT now(),
    updated_at              TIMESTAMPTZ DEFAULT now(),

    UNIQUE(user_id, company_normalized)
);

CREATE INDEX idx_referrer_company ON referrer_profiles(company_normalized) WHERE is_active = true;
```

### referral_requests
```sql
CREATE TABLE referral_requests (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id                 UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    target_company          TEXT NOT NULL,
    target_company_normalized TEXT NOT NULL,
    target_job_id           UUID REFERENCES jobs(id) ON DELETE SET NULL,
    target_role_title       TEXT,

    -- Referral path (one of these populated)
    connection_id           UUID REFERENCES referral_connections(id) ON DELETE SET NULL,
    referrer_profile_id     UUID REFERENCES referrer_profiles(id) ON DELETE SET NULL,

    referral_channel        TEXT NOT NULL,     -- 'linkedin_1st', 'linkedin_2nd', 'community'
    warmth_score            DECIMAL(5,2),
    warmth_factors          JSONB DEFAULT '{}',
    intermediary_name       TEXT,              -- for 2nd-degree paths

    -- Status tracking
    status                  TEXT NOT NULL DEFAULT 'identified',
    status_history          JSONB DEFAULT '[]', -- [{status, changed_at, note}]

    -- Messaging
    message_sent_at         TIMESTAMPTZ,
    message_channel         TEXT,              -- 'linkedin_dm', 'email', 'whatsapp'

    -- Follow-up
    last_followed_up_at     TIMESTAMPTZ,
    follow_up_count         INTEGER DEFAULT 0,
    next_follow_up_at       TIMESTAMPTZ,

    -- Outcome
    response_received_at    TIMESTAMPTZ,
    response_type           TEXT,              -- 'accepted', 'declined', 'no_response'
    referral_submitted_at   TIMESTAMPTZ,
    interview_date          TIMESTAMPTZ,
    outcome_notes           TEXT,

    created_at              TIMESTAMPTZ DEFAULT now(),
    updated_at              TIMESTAMPTZ DEFAULT now()
);

-- Status values: identified, message_drafted, message_sent,
--   response_received, referral_submitted, interview_secured, hired,
--   expired, declined, rejected

CREATE INDEX idx_requests_user ON referral_requests(user_id);
CREATE INDEX idx_requests_status ON referral_requests(user_id, status);
CREATE INDEX idx_requests_followup ON referral_requests(next_follow_up_at)
    WHERE status IN ('message_sent', 'response_received');
```

### message_drafts
```sql
CREATE TABLE message_drafts (
    id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    referral_request_id  UUID NOT NULL REFERENCES referral_requests(id) ON DELETE CASCADE,
    user_id              UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    template_type        TEXT NOT NULL,       -- 'warm_1st_degree', 'cold_2nd_degree',
                                              -- 'alumni_network', 'community_referrer',
                                              -- 'follow_up_gentle', 'follow_up_final'
    subject_line         TEXT,                -- for email channel
    message_body         TEXT NOT NULL,       -- AI-generated
    message_body_edited  TEXT,                -- user's version (null if not edited)
    generation_context   JSONB NOT NULL,      -- inputs for regeneration
    ai_provider          TEXT,
    ai_model             TEXT,
    is_finalized         BOOLEAN DEFAULT false,
    sent_via             TEXT,                -- 'linkedin_dm', 'email', 'whatsapp'
    version              INTEGER DEFAULT 1,
    created_at           TIMESTAMPTZ DEFAULT now()
);
```

### applications
```sql
CREATE TABLE applications (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id         UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    job_id          UUID REFERENCES jobs(id) ON DELETE SET NULL,
    referral_request_id UUID REFERENCES referral_requests(id),  -- links to referral if applicable
    status          TEXT NOT NULL DEFAULT 'saved',
                    -- 'saved', 'applied', 'referred', 'in_review', 'interview',
                    -- 'offer', 'rejected', 'withdrawn'
    match_score     DECIMAL(5,2),
    ats_score       DECIMAL(5,2),
    hiring_probability DECIMAL(5,2),
    applied_at      TIMESTAMPTZ,
    applied_via     TEXT,                   -- 'manual', 'referral', 'copilot'
    notes           TEXT,
    status_history  JSONB DEFAULT '[]',
    next_follow_up  TIMESTAMPTZ,
    created_at      TIMESTAMPTZ DEFAULT now(),
    updated_at      TIMESTAMPTZ DEFAULT now()
);
```

### companies
```sql
CREATE TABLE companies (
    id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name                  TEXT NOT NULL,
    name_normalized       TEXT NOT NULL UNIQUE,
    slug                  TEXT UNIQUE,        -- URL-friendly name
    logo_url              TEXT,
    glassdoor_rating      DECIMAL(3,2),
    glassdoor_url         TEXT,
    interview_experiences JSONB DEFAULT '[]', -- [{role, difficulty, questions[], outcome, date}]
    salary_insights       JSONB DEFAULT '{}', -- {role: {min_lpa, max_lpa, avg_lpa, samples}}
    pros                  TEXT[] DEFAULT '{}',
    cons                  TEXT[] DEFAULT '{}',
    employee_count_range  TEXT,               -- '1-50', '51-200', '201-1000', '1000+'
    industry              TEXT,
    hiring_activity       TEXT,               -- 'high', 'medium', 'low' (derived from job count trends)
    last_scraped_at       TIMESTAMPTZ,
    created_at            TIMESTAMPTZ DEFAULT now()
);
```

### chat_sessions
```sql
CREATE TABLE chat_sessions (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id     UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    title       TEXT,                        -- auto-generated from first message
    messages    JSONB DEFAULT '[]',          -- [{role, content, timestamp}]
    context     TEXT NOT NULL DEFAULT 'general',  -- 'general', 'interview_prep', 'salary_negotiation', 'resume_review'
    context_meta JSONB,                      -- {company_id, job_id} for interview prep context
    created_at  TIMESTAMPTZ DEFAULT now(),
    updated_at  TIMESTAMPTZ DEFAULT now()
);
```

### Row Level Security (applied to all tables)
```sql
-- Users can only access their own data
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users manage own profile" ON profiles FOR ALL USING (auth.uid() = id);

ALTER TABLE referral_connections ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users manage own connections" ON referral_connections FOR ALL USING (auth.uid() = user_id);

ALTER TABLE referrer_profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users manage own referrer profiles" ON referrer_profiles FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Active referrers are discoverable" ON referrer_profiles FOR SELECT USING (is_active = true);

ALTER TABLE referral_requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users manage own requests" ON referral_requests FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Referrers see incoming requests" ON referral_requests FOR SELECT
    USING (referrer_profile_id IN (SELECT id FROM referrer_profiles WHERE user_id = auth.uid()));

ALTER TABLE applications ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users manage own applications" ON applications FOR ALL USING (auth.uid() = user_id);

-- Jobs and companies are readable by all authenticated users
ALTER TABLE jobs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Jobs are readable" ON jobs FOR SELECT USING (auth.uid() IS NOT NULL);

ALTER TABLE companies ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Companies are readable" ON companies FOR SELECT USING (auth.uid() IS NOT NULL);
```

---

## AI Provider Abstraction

```python
# backend/app/services/ai/base.py
from abc import ABC, abstractmethod
from typing import AsyncIterator

class AIProvider(ABC):
    """Abstract base class for AI providers. Swap Claude/OpenAI/Gemini without code changes."""

    @abstractmethod
    async def chat(self, messages: list[dict], system: str = "", temperature: float = 0.7) -> str:
        """Single-turn completion. Returns full response text."""
        ...

    @abstractmethod
    async def chat_stream(self, messages: list[dict], system: str = "", temperature: float = 0.7) -> AsyncIterator[str]:
        """Streaming completion. Yields text chunks."""
        ...

    @abstractmethod
    async def embed(self, text: str) -> list[float]:
        """Generate embedding vector for text. Used for semantic job matching."""
        ...

    @abstractmethod
    async def analyze_resume(self, resume_text: str) -> dict:
        """Parse resume text into structured data (skills, experience, education)."""
        ...
```

```python
# backend/app/services/ai/factory.py
from app.config import settings
from app.services.ai.base import AIProvider
from app.services.ai.claude import ClaudeProvider
from app.services.ai.openai_provider import OpenAIProvider

_providers = {
    "claude": ClaudeProvider,
    "openai": OpenAIProvider,
}

def get_ai_provider() -> AIProvider:
    provider_cls = _providers.get(settings.AI_PROVIDER)
    if not provider_cls:
        raise ValueError(f"Unknown AI provider: {settings.AI_PROVIDER}")
    return provider_cls()
```

Selection via `AI_PROVIDER` env var. Each implementation wraps its respective SDK (anthropic, openai).

---

## Warmth Scoring Algorithm

```python
# backend/app/services/warmth_scoring.py

SCORING_FACTORS = {
    # Connection type
    "linkedin_1st_degree":      {"points": 30, "desc": "Direct LinkedIn connection"},
    "community_referrer":       {"points": 25, "desc": "Opted in to refer on RoleForge"},
    "linkedin_2nd_degree":      {"points": 15, "desc": "Reachable through mutual contact"},

    # Shared background
    "same_alma_mater_premier":  {"points": 20, "desc": "Same IIT/NIT/BITS/IIM"},
    "same_alma_mater_other":    {"points": 10, "desc": "Same college (non-premier)"},
    "same_previous_employer":   {"points": 15, "desc": "Worked at same company before"},

    # Proximity signals
    "same_department":          {"points": 10, "desc": "Works in target role's department"},
    "same_city":                {"points": 5,  "desc": "Same metro area"},
    "senior_title":             {"points": 5,  "desc": "Manager/Director/VP level"},

    # Connection strength
    "connected_5y_plus":        {"points": 10, "desc": "Connected for 5+ years"},
    "connected_2y_plus":        {"points": 5,  "desc": "Connected for 2+ years"},
    "shared_groups":            {"points": 5,  "desc": "Per shared group (max 10pts)"},

    # Community signals
    "high_success_rate":        {"points": 10, "desc": "Referrer with >50% success rate"},
}

# Tiers
HOT_THRESHOLD = 70    # Green badge
WARM_THRESHOLD = 40   # Amber badge
# Below 40 = Cool     # Red/grey badge

# Fresher adjustment: multiply alma_mater factors by 2x
```

**Indian institution normalization:** Map name variations to canonical form.
- "IIT Bombay" = "IITB" = "Indian Institute of Technology Bombay"
- "NIT Trichy" = "NITT" = "National Institute of Technology Tiruchirappalli"
- Maintain a JSON lookup file of 50+ top Indian institutions with aliases.

---

## Company Name Normalization

```python
# backend/app/services/company_normalizer.py

STRIP_SUFFIXES = [
    "pvt ltd", "private limited", "limited", "ltd", "inc", "incorporated",
    "technologies", "solutions", "consulting", "services", "india",
    "corporation", "corp", "co", "llp", "llc",
]

KNOWN_ALIASES = {
    "tcs": "tata consultancy services",
    "hcl": "hcl technologies",
    "infy": "infosys",
    "wipro tech": "wipro",
    "amazon india": "amazon",
    "google india": "google",
    "microsoft india": "microsoft",
    "flipkart internet": "flipkart",
    # ... 100+ common Indian company aliases
}

def normalize(name: str) -> str:
    """Normalize company name for matching across sources."""
    # 1. Lowercase
    # 2. Strip suffixes
    # 3. Check alias table
    # 4. Collapse whitespace
    # 5. Return canonical form
```

Used by: job scraper (normalize job.company_name), LinkedIn CSV import (normalize connection.current_company), referral discovery (match connections to jobs), company insights (match Glassdoor data to jobs).

---

## CTC-to-In-Hand Calculator

```python
# backend/app/services/ctc_calculator.py

def calculate_inhand(ctc_lpa: float, city: str, tax_regime: str = "new") -> dict:
    """
    Convert CTC (Cost to Company) to estimated monthly in-hand salary.

    Indian CTC typically breaks down as:
    - Basic: 40-50% of CTC
    - HRA: 40-50% of Basic (city-dependent: metro vs non-metro)
    - Employer PF: 12% of Basic (capped at ₹1,800/month for basic > ₹15,000)
    - Gratuity: 4.81% of Basic
    - Other: bonuses, stocks, medical, LTA, special allowance

    Deductions:
    - Employee PF: 12% of Basic
    - Professional Tax: ₹200/month (varies by state)
    - Income Tax: per slab (old vs new regime)
    """
    ...
    return {
        "ctc_annual": ctc_lpa * 100000,
        "basic_monthly": ...,
        "hra_monthly": ...,
        "pf_employer_monthly": ...,
        "pf_employee_monthly": ...,
        "gratuity_monthly": ...,
        "professional_tax_monthly": ...,
        "income_tax_monthly": ...,
        "in_hand_monthly": ...,
        "in_hand_annual": ...,
        "effective_tax_rate": ...,
    }
```

---

## Referral Message Templates

Six templates with a shared system prompt:

```python
# backend/app/services/ai/prompts/referral.py

SYSTEM_PROMPT = """
You are a professional communication assistant helping Indian job seekers
craft referral request messages.

Guidelines:
- Tone: Respectful and professional, following Indian business communication norms
- Never be overly casual or use slang
- Use "Sir/Ma'am" only if the contact is significantly senior; otherwise use first name
- Be concise: LinkedIn DM 100-200 words, Email 150-250 words, WhatsApp 80-150 words
- Always include: who you are, how you're connected, what role you're interested in, a specific ask
- Never be pushy or entitled about the referral
- Include a graceful out: "I completely understand if this isn't possible"
- Do not use emojis in professional messages
"""

TEMPLATES = {
    "warm_1st_degree": "...",       # Direct connection, references shared context
    "cold_2nd_degree": "...",       # Opens by naming mutual connection
    "alumni_network": "...",        # "Fellow IIT Bombay alum" angle
    "community_referrer": "...",    # Structured pitch for opt-in referrers
    "follow_up_gentle": "...",      # 5-7 days, acknowledges they're busy
    "follow_up_final": "...",       # 12-14 days, final polite nudge
}
```

---

## API Route Summary

### Auth (handled by Supabase)
- POST /auth/signup, POST /auth/login, POST /auth/logout — via Supabase client SDK
- LinkedIn OAuth — via Supabase OIDC provider

### Profile
| Method | Path | Description |
|--------|------|-------------|
| GET | /profile | Get current user profile |
| PUT | /profile | Update profile fields |
| POST | /profile/resume | Upload resume (PDF/DOCX) → parse + store |

### Jobs
| Method | Path | Description |
|--------|------|-------------|
| GET | /jobs | List jobs (paginated, filterable) |
| GET | /jobs/{id} | Job detail |
| POST | /jobs/match | Get personalized matched jobs for current user |
| GET | /jobs/{id}/ats-score | ATS score for user's resume vs this job |

### Referrals — Connections
| Method | Path | Description |
|--------|------|-------------|
| POST | /referrals/connections/import/csv | Upload LinkedIn CSV |
| GET | /referrals/connections | List imported connections |
| GET | /referrals/connections/stats | Import summary |
| DELETE | /referrals/connections | Delete all connections |

### Referrals — Discovery
| Method | Path | Description |
|--------|------|-------------|
| GET | /referrals/discover/{company_slug} | Find referral paths to company |
| GET | /referrals/discover/job/{job_id} | Find referral paths for job |

### Referrals — Tracking
| Method | Path | Description |
|--------|------|-------------|
| POST | /referrals/requests | Create referral request |
| GET | /referrals/requests | List requests (filterable) |
| GET | /referrals/requests/{id} | Request detail |
| PUT | /referrals/requests/{id}/status | Update status |
| GET | /referrals/dashboard | Aggregated stats |
| GET | /referrals/follow-ups | Pending follow-ups |

### Referrals — Messages
| Method | Path | Description |
|--------|------|-------------|
| POST | /referrals/messages/generate | Generate AI message draft |
| GET | /referrals/messages/{id} | Get draft |
| PUT | /referrals/messages/{id} | Save user edits |
| POST | /referrals/messages/{id}/regenerate | Regenerate with feedback |
| PUT | /referrals/messages/{id}/finalize | Mark finalized + sent |

### Referrals — Community
| Method | Path | Description |
|--------|------|-------------|
| POST | /referrals/referrer-profile | Create referrer profile |
| GET | /referrals/referrer-profile | Get own profiles |
| PUT | /referrals/referrer-profile/{id} | Update |
| GET | /referrals/referrer-profile/{id}/requests | View incoming requests |
| PUT | /referrals/referrer-profile/{id}/requests/{req_id} | Accept/decline |

### Applications
| Method | Path | Description |
|--------|------|-------------|
| POST | /applications | Create (save/apply) |
| GET | /applications | List (filterable by status) |
| PUT | /applications/{id} | Update status, notes |

### Career Coach
| Method | Path | Description |
|--------|------|-------------|
| POST | /coach/chat | Send message (SSE streaming response) |
| GET | /coach/sessions | List past sessions |
| GET | /coach/sessions/{id} | Get session with messages |

### Companies
| Method | Path | Description |
|--------|------|-------------|
| GET | /companies/{slug}/insights | Company insights (reviews, interviews, salary) |

### Salary
| Method | Path | Description |
|--------|------|-------------|
| GET | /salary/ctc-breakup | CTC to in-hand calculation |

---

## Background Workers

| Worker | Schedule | Task |
|--------|----------|------|
| Job Scraper — Naukri | Every 6 hours | Scrape new listings, normalize, dedup, store |
| Job Scraper — LinkedIn | Every 6 hours | Same |
| Embedding Generator | On new job insert | Generate pgvector embedding for semantic matching |
| Freshness Updater | Daily midnight | Decay freshness_score for aging listings, deactivate stale (>30 days) |
| Referral Follow-ups | Daily 9 AM IST | Check overdue follow-ups, create notifications, auto-draft follow-up messages |
| Referrer Monthly Reset | 1st of month | Reset referrals_this_month counter on referrer_profiles |
| Company Scraper — Glassdoor | Weekly | Scrape reviews, ratings, interview experiences |
| Company Scraper — Fishbowl | Weekly | Scrape discussion threads |

---

## Authentication Flow

```
┌─────────┐     ┌──────────┐     ┌──────────┐
│ Frontend │────>│ Supabase │────>│ LinkedIn │  (OAuth)
│ (Next.js)│<────│   Auth   │<────│   OIDC   │
└─────────┘     └──────────┘     └──────────┘
      │                │
      │  JWT token      │  Stores user in auth.users
      │                │
      ▼                ▼
┌─────────┐     ┌──────────┐
│ Backend  │────>│ Supabase │  (validate JWT, query data)
│ (FastAPI)│<────│    DB    │
└─────────┘     └──────────┘
```

1. User signs up/logs in via Supabase client SDK (email+password or LinkedIn OIDC)
2. Supabase returns JWT access token
3. Frontend stores token, sends in `Authorization: Bearer <token>` header to backend
4. Backend `get_current_user` dependency validates JWT against Supabase, extracts user_id
5. All DB queries scoped to user_id via RLS policies

---

## Deployment Architecture (Future)

```
┌──────────────┐    ┌──────────────┐    ┌──────────────┐
│   Vercel      │    │   Railway     │    │   Supabase   │
│   (Frontend)  │───>│   (Backend)   │───>│   (Database)  │
│   Next.js SSR │    │   FastAPI     │    │   PostgreSQL  │
│               │    │   + Celery    │    │   + pgvector  │
│               │    │   + Redis     │    │   + Auth      │
│               │    │               │    │   + Storage   │
└──────────────┘    └──────────────┘    └──────────────┘
```

For MVP: Docker Compose locally. Production deployment target TBD (Vercel + Railway recommended for speed).

---

## Environment Variables

```bash
# .env.example

# Supabase
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_ANON_KEY=eyJ...
SUPABASE_SERVICE_ROLE_KEY=eyJ...   # backend only, for admin operations

# AI Provider
AI_PROVIDER=claude                  # 'claude' | 'openai'
ANTHROPIC_API_KEY=sk-ant-...
OPENAI_API_KEY=sk-...

# Redis (for Celery)
REDIS_URL=redis://localhost:6379/0

# LinkedIn (OAuth via Supabase — configured in Supabase dashboard)
# LINKEDIN_CLIENT_ID=...            # set in Supabase Auth > Providers
# LINKEDIN_CLIENT_SECRET=...

# App
BACKEND_URL=http://localhost:8000
FRONTEND_URL=http://localhost:3000
CORS_ORIGINS=http://localhost:3000
```
