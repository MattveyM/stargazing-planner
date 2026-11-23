-- Week 7: login sessions.
-- When a user logs in, the server makes a random session token, puts it in an httpOnly cookie,
-- and saves a SHA-256 hash of it here. Saving only the hash means that if this table ever leaked,
-- nobody could use it to log in as someone else.
-- Safe to run more than once.
SET client_min_messages = warning;

CREATE TABLE IF NOT EXISTS sessions (
    token_hash  CHAR(64)    PRIMARY KEY,                     -- SHA-256 of the cookie value, in hex
    user_id     INTEGER     NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expires_at  TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS sessions_user_id_idx ON sessions (user_id);
