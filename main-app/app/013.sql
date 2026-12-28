-- 2.5.0: several islands on one map. Everything on the map is in the numbers of the drawing of Fonadhoo, as before.
-- A drawing of another island keeps its own numbers here, and "q" says how they become the numbers of the map.
ALTER TABLE locations
  ADD COLUMN name_dv text,
  ADD COLUMN shown boolean NOT NULL DEFAULT false,                          -- its houses are on the public map
  ADD COLUMN coast jsonb;                                                   -- [[lat, lng], ...], from an open satellite picture. null: not known
UPDATE locations SET shown = true WHERE id = 1;
UPDATE locations SET name_dv = 'ފޮނަދޫ' WHERE id = 1 AND name = 'Fonadhoo';

CREATE TABLE drawings (
  id int GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  location_id int NOT NULL REFERENCES locations,
  name text NOT NULL,
  file_name text,
  width double precision NOT NULL, height double precision NOT NULL,
  data jsonb NOT NULL,                                                      -- { lines, texts, ground } in its own numbers. The plots are in plot_shapes, in the numbers of the map
  rough jsonb NOT NULL,                                                     -- its place on the world before there are points
  place jsonb NOT NULL,                                                     -- its place on the world now
  q jsonb NOT NULL,                                                         -- its own numbers to those of the map
  unsure boolean NOT NULL DEFAULT false,                                    -- the rough place can be far off
  added_by bigint REFERENCES users ON DELETE SET NULL,
  added_at timestamptz NOT NULL DEFAULT now()
);
-- drawing_id null: from the drawing of Fonadhoo, which has versions.
ALTER TABLE addresses ADD COLUMN location_id int NOT NULL DEFAULT 1 REFERENCES locations, ADD COLUMN drawing_id int REFERENCES drawings;
CREATE INDEX address_drawing ON addresses (drawing_id) WHERE drawing_id IS NOT NULL;
ALTER TABLE roads ADD COLUMN location_id int NOT NULL DEFAULT 1 REFERENCES locations, ADD COLUMN drawing_id int REFERENCES drawings ON DELETE CASCADE;
ALTER TABLE closed_roads ADD COLUMN location_id int NOT NULL DEFAULT 1 REFERENCES locations, ADD COLUMN drawing_id int REFERENCES drawings ON DELETE CASCADE;
-- x and y of a point are in the numbers of its own drawing. A typed point has no accuracy.
ALTER TABLE place_points ADD COLUMN drawing_id int REFERENCES drawings ON DELETE CASCADE, ALTER COLUMN accuracy_m DROP NOT NULL;
