-- 1.4.0: own settings, reading lists, late readings, prices, house photos, underground lines.
ALTER TABLE users ADD COLUMN prefs jsonb NOT NULL DEFAULT '{}';
UPDATE users SET rights = '{details,edit,import,photos,addphotos,meters,read,check,assign,people,map,lines,fields,history,settings}'
  WHERE rights @> '{details,edit,import,meters,read,check,people,map,fields,history,settings}';

ALTER TABLE meters ADD COLUMN fee boolean NOT NULL DEFAULT false;       -- the fixed monthly fee is on the bill of this meter
UPDATE meters SET fee = true WHERE id IN (SELECT min(id) FROM meters WHERE active AND kind = 'electricity' GROUP BY address_id);

ALTER TABLE readings ALTER COLUMN photo_file DROP NOT NULL,
  ADD COLUMN late text CHECK (late IN ('previous','missing')),          -- typed in afterwards, counts only once approved
  ADD COLUMN reason text,
  ADD COLUMN checked_by bigint REFERENCES users,
  ADD COLUMN checked_at timestamptz;
CREATE INDEX reading_late ON readings (meter_id) WHERE late IS NOT NULL AND status = 'check';
CREATE VIEW counted AS SELECT * FROM readings WHERE status = 'accepted' OR (status = 'check' AND late IS NULL);

CREATE TABLE reading_lists (
  month date NOT NULL CHECK (month = date_trunc('month', month)::date),
  user_id bigint NOT NULL REFERENCES users ON DELETE CASCADE,
  meter_id bigint NOT NULL REFERENCES meters ON DELETE CASCADE,
  given_by bigint REFERENCES users,
  given_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (month, user_id, meter_id)
);

CREATE TABLE house_photos (
  id uuid PRIMARY KEY,
  address_id text NOT NULL REFERENCES addresses ON DELETE CASCADE,
  slot int NOT NULL CHECK (slot IN (1,2)),
  status text NOT NULL CHECK (status IN ('live','waiting','old')),
  added_by bigint NOT NULL REFERENCES users,
  added_at timestamptz NOT NULL DEFAULT now(),
  decided_by bigint REFERENCES users,
  decided_at timestamptz
);
CREATE UNIQUE INDEX one_live_photo ON house_photos (address_id, slot) WHERE status = 'live';
CREATE INDEX photo_waiting ON house_photos (added_at) WHERE status = 'waiting';

CREATE TABLE net_lines (
  id int GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  kind text NOT NULL CHECK (kind IN ('electricity','fiber','water','sewerage')),
  name text,
  points jsonb NOT NULL,
  depth numeric(6,2), size text, material text, year int, condition text, note text,
  source text NOT NULL DEFAULT 'app' CHECK (source IN ('app','svg')),
  removed boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by bigint REFERENCES users
);
ALTER TABLE map_versions ADD COLUMN net jsonb;                          -- where the lines were in this version

INSERT INTO settings VALUES
  ('public_search', 'true'),                                            -- the public must sign in to search
  ('public_lines', '{"electricity":false,"fiber":false,"water":false,"sewerage":false,"details":false}'),
  ('samples', 'true'),
  ('signin', '{"title":"Fonadhoo address map","note":"Find any house in Fonadhoo by name. Forgot your password? Ask the admin.","logo":null}'),
  ('layer', '{"strength":35}'),
  ('google', '{"key":""}'),
  ('place', 'null'),                                                    -- where the drawing lies on the world map
  ('unit', 'null'),                                                     -- metres for one unit of the drawing, typed by hand
  ('prices', '[{"from":"2000-01","steps":[[100,1.25],[200,1.5],[300,1.5],[400,1.5],[500,2.66],[600,3.2]],"above":null,"discount":0.12,"fee":150}]')
ON CONFLICT DO NOTHING;
