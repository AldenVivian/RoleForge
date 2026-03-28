-- ============================================
-- JOBS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS public.jobs (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title               TEXT NOT NULL,
    company_name        TEXT NOT NULL,
    company_normalized  TEXT NOT NULL,
    company_id          UUID,
    location            TEXT,
    is_remote           BOOLEAN DEFAULT false,
    salary_min_lpa      DECIMAL,
    salary_max_lpa      DECIMAL,
    ctc_breakup         JSONB,
    description         TEXT,
    requirements        TEXT[] DEFAULT '{}',
    skills_required     TEXT[] DEFAULT '{}',
    experience_min      INTEGER,
    experience_max      INTEGER,
    source              TEXT NOT NULL,
    source_url          TEXT,
    source_job_id       TEXT,
    posted_at           TIMESTAMPTZ,
    scraped_at          TIMESTAMPTZ DEFAULT now(),
    freshness_score     DECIMAL DEFAULT 100,
    is_active           BOOLEAN DEFAULT true,
    embedding           vector(1536),
    created_at          TIMESTAMPTZ DEFAULT now()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_jobs_company ON public.jobs(company_normalized);
CREATE INDEX IF NOT EXISTS idx_jobs_location ON public.jobs(location);
CREATE INDEX IF NOT EXISTS idx_jobs_salary ON public.jobs(salary_min_lpa, salary_max_lpa);
CREATE INDEX IF NOT EXISTS idx_jobs_experience ON public.jobs(experience_min, experience_max);
CREATE INDEX IF NOT EXISTS idx_jobs_active ON public.jobs(is_active) WHERE is_active = true;
CREATE INDEX IF NOT EXISTS idx_jobs_source ON public.jobs(source);
CREATE INDEX IF NOT EXISTS idx_jobs_posted ON public.jobs(posted_at DESC);
CREATE INDEX IF NOT EXISTS idx_jobs_skills ON public.jobs USING GIN(skills_required);
CREATE INDEX IF NOT EXISTS idx_jobs_search ON public.jobs
    USING GIN(to_tsvector('english', coalesce(title, '') || ' ' || coalesce(company_name, '') || ' ' || coalesce(description, '')));

-- Approximate deduplication
CREATE UNIQUE INDEX IF NOT EXISTS idx_jobs_dedup
    ON public.jobs(company_normalized, lower(title), location)
    WHERE is_active = true;

-- RLS — all authenticated users can read jobs
ALTER TABLE public.jobs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can read jobs"
    ON public.jobs FOR SELECT
    USING (auth.uid() IS NOT NULL);

-- Service role can insert/update (scrapers run with service key)
CREATE POLICY "Service role manages jobs"
    ON public.jobs FOR ALL
    USING (auth.role() = 'service_role');

-- ============================================
-- COMPANIES TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS public.companies (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name                TEXT NOT NULL,
    name_normalized     TEXT NOT NULL UNIQUE,
    slug                TEXT UNIQUE,
    logo_url            TEXT,
    glassdoor_rating    DECIMAL(3,2),
    glassdoor_url       TEXT,
    interview_experiences JSONB DEFAULT '[]',
    salary_insights     JSONB DEFAULT '{}',
    pros                TEXT[] DEFAULT '{}',
    cons                TEXT[] DEFAULT '{}',
    employee_count_range TEXT,
    industry            TEXT,
    hiring_activity     TEXT,
    last_scraped_at     TIMESTAMPTZ,
    created_at          TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_companies_normalized ON public.companies(name_normalized);

-- FK from jobs to companies
ALTER TABLE public.jobs
    ADD CONSTRAINT fk_jobs_company
    FOREIGN KEY (company_id) REFERENCES public.companies(id)
    ON DELETE SET NULL;

-- RLS
ALTER TABLE public.companies ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can read companies"
    ON public.companies FOR SELECT
    USING (auth.uid() IS NOT NULL);

CREATE POLICY "Service role manages companies"
    ON public.companies FOR ALL
    USING (auth.role() = 'service_role');
