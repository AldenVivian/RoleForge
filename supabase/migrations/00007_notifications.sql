-- Notifications table for in-app notifications (follow-up reminders, referral
-- responses, new matches, status updates).

CREATE TABLE IF NOT EXISTS notifications (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id     UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    type        TEXT NOT NULL,       -- 'follow_up_reminder', 'referral_accepted', 'referral_declined', 'new_match', 'status_update'
    title       TEXT NOT NULL,
    body        TEXT,
    metadata    JSONB DEFAULT '{}',  -- {request_id, job_id, etc.}
    is_read     BOOLEAN DEFAULT false,
    created_at  TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX idx_notifications_user ON notifications(user_id);
CREATE INDEX idx_notifications_unread ON notifications(user_id, is_read) WHERE is_read = false;

ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users manage own notifications" ON notifications FOR ALL USING (auth.uid() = user_id);
