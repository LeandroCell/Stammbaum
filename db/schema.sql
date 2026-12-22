-- Safe to run repeatedly (npm run db:setup).

-- The whole tree is one document with a revision, see docs/decisions/0001.
CREATE TABLE IF NOT EXISTS tree_state (
  id SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  revision INTEGER NOT NULL,
  tree JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO tree_state (id, revision, tree)
VALUES (1, 0, '{"people": [], "families": []}')
ON CONFLICT (id) DO NOTHING;

-- Added later, so separate: who saved the current state.
ALTER TABLE tree_state ADD COLUMN IF NOT EXISTS updated_by TEXT;

-- Earlier states, the last 50. Date and user are those of the state itself;
-- created_at is when it was put aside.
CREATE TABLE IF NOT EXISTS tree_snapshots (
  id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  tree JSONB NOT NULL,
  saved_at TIMESTAMPTZ NOT NULL,
  saved_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  is_locked BOOLEAN NOT NULL DEFAULT false,
  -- Raised by every password change and lock. A session counts only while it
  -- carries the same number.
  access_version INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Only a hash of the cookie's token, so a copied database opens no session.
CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  access_version INTEGER NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL
);

-- Failed sign-ins of the last 15 minutes, older rows are deleted on the way.
CREATE TABLE IF NOT EXISTS login_attempts (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name TEXT NOT NULL,
  network TEXT NOT NULL,
  attempted_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Photos and PDFs, see docs/decisions/0003. They never change; the tree refers
-- to them as /api/files/<id>.
CREATE TABLE IF NOT EXISTS files (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  type TEXT NOT NULL CHECK (type IN ('image/jpeg', 'application/pdf')),
  data BYTEA NOT NULL,
  thumb BYTEA CHECK ((thumb IS NOT NULL) = (type = 'image/jpeg')),
  uploaded_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Added later: files of earlier states that were deleted on purpose. They go
-- as soon as nothing refers to them any more.
ALTER TABLE files ADD COLUMN IF NOT EXISTS is_released BOOLEAN NOT NULL DEFAULT false;

-- Unexpected errors of the last 90 days, without messages or anything else that
-- could name someone, see docs/decisions/0006.
CREATE TABLE IF NOT EXISTS error_log (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  occurred_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  source TEXT NOT NULL CHECK (source IN ('server', 'browser')),
  request_id UUID,
  place TEXT,
  name TEXT NOT NULL,
  code TEXT
);
