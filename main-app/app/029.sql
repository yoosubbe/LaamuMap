-- 2.22.0: people stay signed in, and how many devices one person may use at once.
-- "id" is what the screen gets. The token and its mark never leave the server.
ALTER TABLE sessions ADD COLUMN id uuid NOT NULL DEFAULT gen_random_uuid(), ADD COLUMN kind text, ADD COLUMN made_at timestamptz, ADD COLUMN used_at timestamptz;
UPDATE sessions SET made_at = expires_at - interval '12 hours', used_at = expires_at - interval '12 hours';
ALTER TABLE sessions ALTER COLUMN made_at SET DEFAULT now(), ALTER COLUMN made_at SET NOT NULL, ALTER COLUMN used_at SET DEFAULT now(), ALTER COLUMN used_at SET NOT NULL;
CREATE UNIQUE INDEX sessions_id ON sessions (id);
CREATE INDEX sessions_user ON sessions (user_id);
-- Limits by name, so that others than "devices" can follow. Not there: no limit is set here. 0: no limit, also when a group has one.
ALTER TABLE users ADD COLUMN limits jsonb NOT NULL DEFAULT '{}';
ALTER TABLE people_groups ADD COLUMN limits jsonb NOT NULL DEFAULT '{}';
-- 'limits': a group that only holds limits. It has no islands and no ticks, and changes nobody's rights.
ALTER TABLE people_groups ADD COLUMN kind text NOT NULL DEFAULT 'rights' CHECK (kind IN ('rights', 'limits') AND (kind = 'rights' OR isles = '{}' AND rights = '{}'));
