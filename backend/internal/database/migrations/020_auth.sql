ALTER TABLE users
    ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE,
    ADD COLUMN IF NOT EXISTS teacher_requested_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS google_subject TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS users_google_subject_idx
    ON users (google_subject) WHERE google_subject IS NOT NULL;

CREATE TABLE auth_sessions (
    id TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    expires_at TIMESTAMPTZ NOT NULL,
    revoked_at TIMESTAMPTZ
);

CREATE INDEX auth_sessions_user_idx ON auth_sessions (user_id);
CREATE INDEX auth_sessions_expires_idx ON auth_sessions (expires_at);

CREATE TABLE auth_refresh_tokens (
    token_hash TEXT PRIMARY KEY,
    session_id TEXT NOT NULL REFERENCES auth_sessions(id) ON DELETE CASCADE,
    consumed_at TIMESTAMPTZ
);

CREATE INDEX auth_refresh_tokens_session_idx ON auth_refresh_tokens (session_id);

CREATE TABLE auth_login_attempts (
    user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE RESTRICT,
    window_started_at TIMESTAMPTZ NOT NULL,
    attempts INTEGER NOT NULL CHECK (attempts > 0)
);

ALTER TABLE password_reset_otps
    ADD COLUMN IF NOT EXISTS attempts INTEGER NOT NULL DEFAULT 0,
    ALTER COLUMN expires_at TYPE TIMESTAMPTZ USING expires_at AT TIME ZONE 'UTC',
    ALTER COLUMN created_at TYPE TIMESTAMPTZ USING created_at AT TIME ZONE 'UTC';
UPDATE password_reset_otps SET used = TRUE WHERE NOT used;

-- Match the exact historical fixture hashes without removing related records.
UPDATE users
SET password_hash = '!', is_active = FALSE, archived_at = COALESCE(archived_at, NOW())
WHERE password_hash IN (
    '$2b$12$XDzZsbQ7Hpn5OwFXzVD20O3ZZrAE3WzK.edgub.wafngZnl0zrvnm',
    '$2b$12$Z9EppxcXhijEuej1AgfbB./e/gdDrn8PoRabwkwCBCg3VVgrNtBce',
    '$2b$12$h6a7mtkIKhxCAgV1DivMfuYCxPwGVgl1pbw.iCXvoJuyuiqbx6Jle'
);
