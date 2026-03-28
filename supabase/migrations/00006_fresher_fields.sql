-- ============================================
-- FRESHER-SPECIFIC PROFILE FIELDS
-- ============================================
-- Add columns for projects, internships, and certifications
-- to better serve fresher profiles where work_experience is sparse.

ALTER TABLE public.profiles
    ADD COLUMN IF NOT EXISTS projects JSONB DEFAULT '[]',
    -- [{name, description, tech_stack[], url, duration}]
    ADD COLUMN IF NOT EXISTS internships JSONB DEFAULT '[]',
    -- [{title, company, from_date, to_date, description}]
    ADD COLUMN IF NOT EXISTS certifications JSONB DEFAULT '[]';
    -- [{name, issuer, year, url}]

-- Index on is_fresher for efficient fresher-specific queries
CREATE INDEX IF NOT EXISTS idx_profiles_is_fresher
    ON public.profiles(is_fresher) WHERE is_fresher = true;
