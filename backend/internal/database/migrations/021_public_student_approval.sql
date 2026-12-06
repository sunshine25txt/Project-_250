ALTER TABLE users ADD COLUMN IF NOT EXISTS student_requested_at TIMESTAMPTZ;
ALTER TABLE users ADD CONSTRAINT users_single_registration_request
    CHECK (teacher_requested_at IS NULL OR student_requested_at IS NULL),
    ADD CONSTRAINT users_pending_registration_is_inactive
    CHECK ((teacher_requested_at IS NULL AND student_requested_at IS NULL) OR (NOT is_active AND role = 'student'));
