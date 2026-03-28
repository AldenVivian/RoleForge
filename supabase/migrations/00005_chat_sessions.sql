-- ============================================
-- CHAT SESSIONS (AI career coach conversations)
-- ============================================
CREATE TABLE IF NOT EXISTS public.chat_sessions (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id         UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    title           TEXT,
    context         TEXT NOT NULL DEFAULT 'general',
    -- context values: 'general', 'interview_prep', 'salary_negotiation', 'resume_review', 'campus_placement'
    company_id      UUID REFERENCES public.companies(id) ON DELETE SET NULL,
    job_id          UUID REFERENCES public.jobs(id) ON DELETE SET NULL,
    created_at      TIMESTAMPTZ DEFAULT now(),
    updated_at      TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_chat_sessions_user
    ON public.chat_sessions(user_id, updated_at DESC);

-- RLS
ALTER TABLE public.chat_sessions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage own sessions"
    ON public.chat_sessions FOR ALL
    USING (auth.uid() = user_id);

CREATE POLICY "Service role manages sessions"
    ON public.chat_sessions FOR ALL
    USING (auth.role() = 'service_role');


-- ============================================
-- CHAT MESSAGES (individual messages in a session)
-- ============================================
CREATE TABLE IF NOT EXISTS public.chat_messages (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id      UUID NOT NULL REFERENCES public.chat_sessions(id) ON DELETE CASCADE,
    role            TEXT NOT NULL,  -- 'user' or 'assistant'
    content         TEXT NOT NULL,
    created_at      TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_chat_messages_session
    ON public.chat_messages(session_id, created_at ASC);

-- RLS
ALTER TABLE public.chat_messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage own messages"
    ON public.chat_messages FOR ALL
    USING (
        session_id IN (
            SELECT id FROM public.chat_sessions WHERE user_id = auth.uid()
        )
    );

CREATE POLICY "Service role manages messages"
    ON public.chat_messages FOR ALL
    USING (auth.role() = 'service_role');
