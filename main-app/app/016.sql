-- 2.8.0: the map of one island, or of all, as a file that can go back into the app, and the older drawings of the other islands.
-- What was downloaded: a file remembers only its number, so the app knows where its drawing lies.
CREATE TABLE map_files (
  id int GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  location_id int REFERENCES locations ON DELETE CASCADE,        -- empty: all islands
  place jsonb NOT NULL,                                          -- the numbers of the file on the world
  drawings jsonb NOT NULL,                                       -- [{ id, place }] the drawings in it, where they lay then
  added_by bigint REFERENCES users ON DELETE SET NULL,
  added_at timestamptz NOT NULL DEFAULT now()
);
-- A drawing of another island before a changed file took its place. Shapes are in the numbers of the drawing.
CREATE TABLE drawing_versions (
  id int GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  drawing_id int NOT NULL REFERENCES drawings ON DELETE CASCADE,
  file_name text,
  data jsonb NOT NULL,
  shapes jsonb NOT NULL,                                         -- [{ id, p, f }]
  splits jsonb NOT NULL,                                         -- the blocks that were divided then
  added_by bigint REFERENCES users ON DELETE SET NULL,
  added_at timestamptz NOT NULL DEFAULT now()
);
