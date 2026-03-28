-- Add work email verification fields to referrer_profiles
ALTER TABLE referrer_profiles ADD COLUMN IF NOT EXISTS work_email TEXT;
ALTER TABLE referrer_profiles ADD COLUMN IF NOT EXISTS work_email_verified BOOLEAN DEFAULT false;
ALTER TABLE referrer_profiles ADD COLUMN IF NOT EXISTS verification_token TEXT;
ALTER TABLE referrer_profiles ADD COLUMN IF NOT EXISTS verification_token_expires_at TIMESTAMPTZ;

-- Index for token lookup
CREATE INDEX IF NOT EXISTS idx_referrer_profiles_verification_token
    ON referrer_profiles(verification_token)
    WHERE verification_token IS NOT NULL;
