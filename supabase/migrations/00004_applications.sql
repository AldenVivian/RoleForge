-- Applications table: unified job application tracking
-- Links to jobs (optional) and referral_requests (if referral-driven)

CREATE TABLE IF NOT EXISTS applications (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id             UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    job_id              UUID REFERENCES jobs(id) ON DELETE SET NULL,
    referral_request_id UUID REFERENCES referral_requests(id) ON DELETE SET NULL,
    status              TEXT NOT NULL DEFAULT 'saved',
    -- Valid statuses: 'saved', 'applied', 'referred', 'in_review',
    --   'interview', 'offer', 'rejected', 'withdrawn'
    match_score         DECIMAL(5,2),
    ats_score           DECIMAL(5,2),
    hiring_probability  DECIMAL(5,2),
    applied_at          TIMESTAMPTZ,
    applied_via         TEXT,                   -- 'manual', 'referral', 'copilot'
    notes               TEXT,
    status_history      JSONB DEFAULT '[]',     -- [{status, changed_at, note}]
    next_follow_up      TIMESTAMPTZ,
    created_at          TIMESTAMPTZ DEFAULT now(),
    updated_at          TIMESTAMPTZ DEFAULT now()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_applications_user ON applications(user_id);
CREATE INDEX IF NOT EXISTS idx_applications_user_status ON applications(user_id, status);
CREATE INDEX IF NOT EXISTS idx_applications_job ON applications(job_id);
CREATE INDEX IF NOT EXISTS idx_applications_referral ON applications(referral_request_id);
CREATE INDEX IF NOT EXISTS idx_applications_follow_up ON applications(next_follow_up)
    WHERE status IN ('applied', 'referred', 'in_review', 'interview');

-- Row Level Security
ALTER TABLE applications ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage own applications" ON applications
    FOR ALL USING (auth.uid() = user_id);

-- Trigger to auto-update updated_at
CREATE OR REPLACE FUNCTION update_applications_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER applications_updated_at
    BEFORE UPDATE ON applications
    FOR EACH ROW
    EXECUTE FUNCTION update_applications_updated_at();
