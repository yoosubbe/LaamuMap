-- 1.9.0: pre-reading lists. Houses without a place, Sub numbers, named lists, four decimals.
ALTER TABLE meters ADD COLUMN sub text, ADD COLUMN phases int, ADD COLUMN ctype text;   -- ctype as printed on the list: D, B, BS, G
CREATE INDEX meter_sub ON meters (sub) WHERE active;

DROP VIEW counted;
ALTER TABLE readings ALTER COLUMN value TYPE numeric(15,4);
CREATE VIEW counted AS SELECT * FROM readings WHERE status = 'accepted' OR (status = 'check' AND late IS NULL);

ALTER TABLE reading_lists ADD COLUMN name text NOT NULL DEFAULT '', ADD COLUMN taken_from text, ADD COLUMN pos int;
CREATE TABLE list_people (            -- the name printed on a list, and the account it means
  name text PRIMARY KEY,
  user_id bigint NOT NULL REFERENCES users ON DELETE CASCADE
);
CREATE TABLE house_names (            -- other spellings of a house, learned from lists
  name text PRIMARY KEY,
  address_id text NOT NULL REFERENCES addresses ON DELETE CASCADE
);
CREATE TABLE list_waiting (           -- meters a reader found that someone with the right has to add
  id int GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name text NOT NULL, who text,
  rows jsonb NOT NULL,
  month date NOT NULL,
  added_by bigint NOT NULL REFERENCES users ON DELETE CASCADE,
  added_at timestamptz NOT NULL DEFAULT now()
);
