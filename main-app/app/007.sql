-- 1.8.0: names and meters apart, own reading lists, fixing a reading, more kinds of requests, doors, closed roads, shops.
UPDATE users SET rights = rights || '{addmeters}'::text[] WHERE 'edit' = ANY(rights) AND NOT 'addmeters' = ANY(rights);

ALTER TABLE reading_lists ADD COLUMN own boolean NOT NULL DEFAULT false;     -- made by the reader, only for himself
UPDATE reading_lists l SET own = true FROM users u WHERE u.id = l.user_id AND l.given_by = l.user_id AND NOT 'assign' = ANY(u.rights);
ALTER TABLE reading_lists DROP CONSTRAINT reading_lists_pkey;
ALTER TABLE reading_lists ADD PRIMARY KEY (month, user_id, meter_id, own);

ALTER TABLE readings ADD COLUMN was numeric,                                 -- the first number, when the reader fixed it
  ADD COLUMN edited_at timestamptz;
CREATE OR REPLACE VIEW counted AS SELECT * FROM readings WHERE status = 'accepted' OR (status = 'check' AND late IS NULL);

ALTER TABLE addresses ADD COLUMN door_x double precision, ADD COLUMN door_y double precision;  -- never sent to the public

ALTER TABLE corrections ALTER COLUMN address_id DROP NOT NULL,
  ADD COLUMN kind text NOT NULL DEFAULT 'name' CHECK (kind IN ('name','place','door','road')),
  ADD COLUMN target_id text REFERENCES addresses ON DELETE CASCADE,
  ADD COLUMN x double precision, ADD COLUMN y double precision,
  ADD COLUMN why text, ADD COLUMN until date,
  ADD COLUMN code text;
CREATE UNIQUE INDEX correction_code ON corrections (code);
CREATE TABLE request_photos (
  id uuid PRIMARY KEY,
  correction_id int NOT NULL REFERENCES corrections ON DELETE CASCADE,
  added_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE closed_roads (
  id int GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  x double precision NOT NULL, y double precision NOT NULL,
  why text NOT NULL, until date,
  closed_by bigint REFERENCES users ON DELETE SET NULL,
  closed_at timestamptz NOT NULL DEFAULT now(),
  opened_at timestamptz
);

CREATE TABLE shops (
  address_id text PRIMARY KEY REFERENCES addresses ON DELETE CASCADE,
  public boolean NOT NULL DEFAULT false,
  phone text, week text, friday text, note text                              -- hours as 08:00-22:00, 'closed' or null
);
