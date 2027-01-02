-- Free accounts: people register themselves, and what somebody may use in one day.
-- registered_at: made by the person. approved: false waits until somebody with "People and rights" says yes.
ALTER TABLE users ADD COLUMN registered_at timestamptz, ADD COLUMN approved boolean NOT NULL DEFAULT true;
-- One fixed group for them. It only holds limits, so nobody gets a right with it. Nobody is in it before someone registers.
ALTER TABLE people_groups ADD COLUMN free boolean NOT NULL DEFAULT false CHECK (NOT free OR kind = 'limits');
CREATE UNIQUE INDEX people_groups_free ON people_groups (free) WHERE free;
INSERT INTO people_groups(name, isles, rights, kind, limits, free)
  SELECT CASE WHEN EXISTS (SELECT 1 FROM people_groups WHERE lower(name) = 'free accounts') THEN 'Free accounts (registered)' ELSE 'Free accounts' END, '{}', '{}', 'limits', '{"devices":2,"search":20,"way":10}', true;
-- What was used today. who: "u" and the account, or "v" and a mark of a visitor's browser. place is only a mark too, and everything older than today is deleted.
CREATE TABLE day_uses (
  day date NOT NULL,
  who text NOT NULL,
  what text NOT NULL,
  place text NOT NULL,
  PRIMARY KEY (day, who, what, place)
);
