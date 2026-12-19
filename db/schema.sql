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
