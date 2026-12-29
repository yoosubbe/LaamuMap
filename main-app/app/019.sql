-- 2.10.0: English names that the app wrote from the Dhivehi of a drawing. People who may edit names look at them once: right, or corrected.
CREATE TABLE names_to_check (
  id serial PRIMARY KEY,
  kind text NOT NULL CHECK (kind IN ('house', 'road')),
  location_id int NOT NULL REFERENCES locations(id) ON DELETE CASCADE,
  dv text NOT NULL,                                        -- as in the drawing
  en text NOT NULL,                                        -- what the app wrote
  how text NOT NULL CHECK (how IN ('meaning', 'sound')),   -- guessed as an English word, or letter by letter
  now_en text,                                             -- the corrected name, or the same one when it was right
  done_at timestamptz, done_by int REFERENCES users(id) ON DELETE SET NULL,
  UNIQUE (kind, location_id, dv, en)
);
