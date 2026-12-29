-- 2.13.0: groups of people. A group has islands and ticks, and a tick counts only on the islands of its own group.
CREATE TABLE people_groups (
  id serial PRIMARY KEY,
  name text NOT NULL,
  isles int[],                                                           -- null: all islands, also those that come later
  rights text[] NOT NULL DEFAULT '{}',
  made_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX people_groups_name ON people_groups (lower(name));
CREATE TABLE group_people (
  group_id int NOT NULL REFERENCES people_groups ON DELETE CASCADE,
  user_id bigint NOT NULL REFERENCES users ON DELETE CASCADE,
  PRIMARY KEY (group_id, user_id)
);
CREATE INDEX group_people_user ON group_people (user_id);
-- false: the rights in users.rights count, on all islands, as before. true: only the groups count, also when no group is left.
ALTER TABLE users ADD COLUMN by_groups boolean NOT NULL DEFAULT false;

-- "See house details" was one right. Now the owner, the contact numbers, the other boxes and the photos each have their own. Everyone keeps what they could see.
UPDATE users SET rights = rights || '{owner,contacts}'::text[] WHERE 'details' = ANY (rights);
UPDATE users SET rights = rights || '{seephotos}'::text[];
UPDATE settings SET value = value || '["owner","contacts","seephotos"]' WHERE key = 'rights_known';
-- Which right opens which box.
ALTER TABLE detail_fields ADD COLUMN about text NOT NULL DEFAULT 'other' CHECK (about IN ('owner', 'contact', 'other'));
UPDATE detail_fields SET about = 'contact' WHERE kind = 'phone' OR lower(label) ~ '(number|phone|mobile|contact)' AND lower(label) ~ '(owner|contact|phone|mobile)';
UPDATE detail_fields SET about = 'owner' WHERE about = 'other' AND lower(label) ~ 'owner';

-- The island a line of the history is about. null: the whole app, or a line from before 2.13.0. Only people with the history of all islands see those.
ALTER TABLE history ADD COLUMN location_id int;

-- Modules ask these, never the columns. Without an island: only when the right counts on all islands.
CREATE FUNCTION may(who bigint, what text, isle int) RETURNS boolean LANGUAGE sql STABLE AS
  $$ SELECT EXISTS (SELECT 1 FROM public.users u WHERE u.id = who AND u.active AND (NOT u.by_groups AND what = ANY (u.rights)
       OR u.by_groups AND EXISTS (SELECT 1 FROM public.group_people p JOIN public.people_groups g ON g.id = p.group_id
         WHERE p.user_id = u.id AND what = ANY (g.rights) AND (g.isles IS NULL OR isle = ANY (g.isles))))) $$;
CREATE OR REPLACE FUNCTION may(who bigint, what text) RETURNS boolean LANGUAGE sql STABLE AS
  $$ SELECT public.may(who, what, NULL::int) $$;
-- On one island or more.
CREATE FUNCTION may_somewhere(who bigint, what text) RETURNS boolean LANGUAGE sql STABLE AS
  $$ SELECT EXISTS (SELECT 1 FROM public.users u WHERE u.id = who AND u.active AND (NOT u.by_groups AND what = ANY (u.rights)
       OR u.by_groups AND EXISTS (SELECT 1 FROM public.group_people p JOIN public.people_groups g ON g.id = p.group_id
         WHERE p.user_id = u.id AND what = ANY (g.rights) AND (g.isles IS NULL OR cardinality(g.isles) > 0)))) $$;
-- Rights that someone had until a moment ago, for work that was done before that and waits on a phone without internet. isle 0: things without an island.
CREATE TABLE rights_ended (
  user_id bigint NOT NULL REFERENCES users ON DELETE CASCADE,
  what text NOT NULL,
  isle int NOT NULL,
  at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, what, isle)
);
-- Did this person have the right on this island at that moment, or do they have it now?
CREATE FUNCTION might(who bigint, what text, isle int, moment timestamptz) RETURNS boolean LANGUAGE sql STABLE AS
  $$ SELECT public.may(who, what, isle) OR EXISTS (SELECT 1 FROM public.rights_ended e JOIN public.users u ON u.id = e.user_id AND u.active
       WHERE e.user_id = who AND e.what = $2 AND e.isle = coalesce($3, 0) AND e.at >= moment AND e.at > now() - interval '62 days') $$;
