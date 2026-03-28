-- Enhance the profile creation trigger to capture LinkedIn OIDC metadata.
-- LinkedIn OIDC provides: full_name, email, picture, sub (member ID), email_verified.

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
DECLARE
    _full_name TEXT;
    _linkedin_url TEXT;
    _linkedin_connected BOOLEAN;
BEGIN
    _full_name := COALESCE(
        NEW.raw_user_meta_data->>'full_name',
        NEW.raw_user_meta_data->>'name',
        ''
    );

    -- Detect LinkedIn OIDC provider and extract profile URL from 'sub' claim
    IF NEW.raw_app_meta_data->>'provider' = 'linkedin_oidc' THEN
        _linkedin_connected := true;
        -- LinkedIn OIDC 'sub' is the member identifier
        IF NEW.raw_user_meta_data->>'sub' IS NOT NULL THEN
            _linkedin_url := 'https://www.linkedin.com/in/' || (NEW.raw_user_meta_data->>'sub');
        END IF;
    ELSE
        _linkedin_connected := false;
        _linkedin_url := NULL;
    END IF;

    INSERT INTO public.profiles (id, email, full_name, linkedin_profile_url, linkedin_connected)
    VALUES (
        NEW.id,
        NEW.email,
        _full_name,
        _linkedin_url,
        _linkedin_connected
    );
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
