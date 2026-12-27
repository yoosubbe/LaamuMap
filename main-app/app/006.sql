-- 1.5.0: corrections people suggest, and points measured with a phone that place the drawing on the world.
CREATE TABLE corrections (
  id int GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  address_id text NOT NULL REFERENCES addresses ON DELETE CASCADE,
  name_en text, name_dv text, note text,
  status text NOT NULL DEFAULT 'waiting' CHECK (status IN ('waiting','approved','refused')),
  sent_by bigint REFERENCES users ON DELETE SET NULL,
  sent_at timestamptz NOT NULL DEFAULT now(),
  decided_by bigint REFERENCES users ON DELETE SET NULL,
  decided_at timestamptz
);
CREATE INDEX correction_waiting ON corrections (sent_at) WHERE status = 'waiting';
CREATE TABLE place_points (
  id int GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  x double precision NOT NULL, y double precision NOT NULL,
  lat double precision NOT NULL, lng double precision NOT NULL,
  accuracy_m real NOT NULL, near text,
  added_by bigint REFERENCES users ON DELETE SET NULL,
  added_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO settings VALUES ('corrections', '{"on":true,"public":false}'), ('place_before', 'null') ON CONFLICT DO NOTHING;
