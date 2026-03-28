-- ============================================
-- REFERRAL CONNECTIONS (imported LinkedIn contacts)
-- ============================================
CREATE TABLE IF NOT EXISTS public.referral_connections (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id                 UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    first_name              TEXT NOT NULL,
    last_name               TEXT NOT NULL,
    email                   TEXT,
    linkedin_profile_url    TEXT,
    current_company         TEXT,
    company_normalized      TEXT,
    current_title           TEXT,
    connected_on            DATE,
    education               JSONB DEFAULT '[]',
    past_companies          TEXT[] DEFAULT '{}',
    location                TEXT,
    import_source           TEXT NOT NULL DEFAULT 'csv',
    last_synced_at          TIMESTAMPTZ DEFAULT now(),
    created_at              TIMESTAMPTZ DEFAULT now(),

    UNIQUE(user_id, linkedin_profile_url)
);

CREATE INDEX IF NOT EXISTS idx_connections_user
    ON public.referral_connections(user_id);
CREATE INDEX IF NOT EXISTS idx_connections_company
    ON public.referral_connections(company_normalized);
CREATE INDEX IF NOT EXISTS idx_connections_user_company
    ON public.referral_connections(user_id, company_normalized);
CREATE INDEX IF NOT EXISTS idx_connections_search
    ON public.referral_connections
    USING GIN(to_tsvector('english',
        coalesce(first_name, '') || ' ' || coalesce(last_name, '') || ' ' || coalesce(current_company, '')));

-- RLS
ALTER TABLE public.referral_connections ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage own connections"
    ON public.referral_connections FOR ALL
    USING (auth.uid() = user_id);

CREATE POLICY "Service role manages connections"
    ON public.referral_connections FOR ALL
    USING (auth.role() = 'service_role');


-- ============================================
-- REFERRER PROFILES (community opt-in referrers)
-- ============================================
CREATE TABLE IF NOT EXISTS public.referrer_profiles (
    id                          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id                     UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    company_name                TEXT NOT NULL,
    company_normalized          TEXT NOT NULL,
    job_title                   TEXT,
    department                  TEXT,
    display_name                TEXT NOT NULL,
    bio                         TEXT,
    alma_mater                  TEXT,
    is_active                   BOOLEAN DEFAULT true,
    max_referrals_per_month     INTEGER DEFAULT 5,
    referrals_this_month        INTEGER DEFAULT 0,
    preferred_roles             TEXT[] DEFAULT '{}',
    preferred_experience_min    INTEGER DEFAULT 0,
    preferred_experience_max    INTEGER DEFAULT 30,
    total_referrals_given       INTEGER DEFAULT 0,
    successful_referrals        INTEGER DEFAULT 0,
    created_at                  TIMESTAMPTZ DEFAULT now(),
    updated_at                  TIMESTAMPTZ DEFAULT now(),

    UNIQUE(user_id, company_normalized)
);

CREATE INDEX IF NOT EXISTS idx_referrer_company
    ON public.referrer_profiles(company_normalized) WHERE is_active = true;
CREATE INDEX IF NOT EXISTS idx_referrer_user
    ON public.referrer_profiles(user_id);

-- RLS
ALTER TABLE public.referrer_profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage own referrer profiles"
    ON public.referrer_profiles FOR ALL
    USING (auth.uid() = user_id);

CREATE POLICY "Active referrers are discoverable"
    ON public.referrer_profiles FOR SELECT
    USING (is_active = true);

CREATE POLICY "Service role manages referrer profiles"
    ON public.referrer_profiles FOR ALL
    USING (auth.role() = 'service_role');


-- ============================================
-- REFERRAL REQUESTS (tracking referral attempts)
-- ============================================
CREATE TABLE IF NOT EXISTS public.referral_requests (
    id                          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id                     UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    target_company              TEXT NOT NULL,
    target_company_normalized   TEXT NOT NULL,
    target_job_id               UUID REFERENCES public.jobs(id) ON DELETE SET NULL,
    target_role_title           TEXT,

    -- Referral path (one of these populated)
    connection_id               UUID REFERENCES public.referral_connections(id) ON DELETE SET NULL,
    referrer_profile_id         UUID REFERENCES public.referrer_profiles(id) ON DELETE SET NULL,

    referral_channel            TEXT NOT NULL,
    warmth_score                DECIMAL(5,2),
    warmth_factors              JSONB DEFAULT '{}',
    intermediary_name           TEXT,

    -- Status tracking
    status                      TEXT NOT NULL DEFAULT 'identified',
    status_history              JSONB DEFAULT '[]',

    -- Messaging
    message_sent_at             TIMESTAMPTZ,
    message_channel             TEXT,

    -- Follow-up
    last_followed_up_at         TIMESTAMPTZ,
    follow_up_count             INTEGER DEFAULT 0,
    next_follow_up_at           TIMESTAMPTZ,

    -- Outcome
    response_received_at        TIMESTAMPTZ,
    response_type               TEXT,
    referral_submitted_at       TIMESTAMPTZ,
    interview_date              TIMESTAMPTZ,
    outcome_notes               TEXT,

    created_at                  TIMESTAMPTZ DEFAULT now(),
    updated_at                  TIMESTAMPTZ DEFAULT now()
);

-- Status values: identified, message_drafted, message_sent,
--   response_received, referral_submitted, interview_secured, hired,
--   expired, declined, rejected

CREATE INDEX IF NOT EXISTS idx_requests_user
    ON public.referral_requests(user_id);
CREATE INDEX IF NOT EXISTS idx_requests_status
    ON public.referral_requests(user_id, status);
CREATE INDEX IF NOT EXISTS idx_requests_company
    ON public.referral_requests(target_company_normalized);
CREATE INDEX IF NOT EXISTS idx_requests_followup
    ON public.referral_requests(next_follow_up_at)
    WHERE status IN ('message_sent', 'response_received');

-- RLS
ALTER TABLE public.referral_requests ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage own requests"
    ON public.referral_requests FOR ALL
    USING (auth.uid() = user_id);

CREATE POLICY "Referrers see incoming requests"
    ON public.referral_requests FOR SELECT
    USING (referrer_profile_id IN (
        SELECT id FROM public.referrer_profiles WHERE user_id = auth.uid()
    ));

CREATE POLICY "Service role manages requests"
    ON public.referral_requests FOR ALL
    USING (auth.role() = 'service_role');


-- ============================================
-- MESSAGE DRAFTS (AI-generated referral messages)
-- ============================================
CREATE TABLE IF NOT EXISTS public.message_drafts (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    referral_request_id     UUID NOT NULL REFERENCES public.referral_requests(id) ON DELETE CASCADE,
    user_id                 UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    template_type           TEXT NOT NULL,
    subject_line            TEXT,
    message_body            TEXT NOT NULL,
    message_body_edited     TEXT,
    generation_context      JSONB NOT NULL,
    ai_provider             TEXT,
    ai_model                TEXT,
    is_finalized            BOOLEAN DEFAULT false,
    sent_via                TEXT,
    version                 INTEGER DEFAULT 1,
    created_at              TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_drafts_request
    ON public.message_drafts(referral_request_id);
CREATE INDEX IF NOT EXISTS idx_drafts_user
    ON public.message_drafts(user_id);

-- RLS
ALTER TABLE public.message_drafts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage own drafts"
    ON public.message_drafts FOR ALL
    USING (auth.uid() = user_id);

CREATE POLICY "Service role manages drafts"
    ON public.message_drafts FOR ALL
    USING (auth.role() = 'service_role');
