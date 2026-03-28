-- Add decline reason column to referral_requests
ALTER TABLE referral_requests
    ADD COLUMN IF NOT EXISTS decline_reason TEXT;

-- Common decline reason values:
-- 'not_hiring' — "We're not actively hiring for this role"
-- 'not_qualified' — "Candidate doesn't meet minimum requirements"
-- 'at_capacity' — "I've reached my referral limit"
-- 'dont_know_role' — "I'm not familiar with this role/team"
-- 'other' — free-text in outcome_notes
