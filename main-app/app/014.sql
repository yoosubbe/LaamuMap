-- 2.6.0: roads drawn by driving, and what every drive found.
-- Both keep latitude and longitude, so they stay in their place when a drawing moves.
CREATE TABLE drives (
  id int GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  track jsonb NOT NULL,                         -- [[lat, lng], ...] where was driven
  metres int NOT NULL,
  found jsonb NOT NULL,                         -- what it told about the map, see public/drive.js
  added_by bigint REFERENCES users ON DELETE SET NULL,
  added_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE driven_roads (
  id int GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  points jsonb NOT NULL,                        -- [[lat, lng], ...] the middle of the road
  width real NOT NULL,                          -- in metres
  seen boolean NOT NULL DEFAULT true,           -- false: a drawing shows this road already, so it is only for directions
  drive_id int REFERENCES drives ON DELETE SET NULL,
  added_by bigint REFERENCES users ON DELETE SET NULL,
  added_at timestamptz NOT NULL DEFAULT now()
);
-- Small steps of a block, or of a whole drawing, because many drives said so. Each one can be undone.
CREATE TABLE map_moves (
  id int GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  version int REFERENCES map_versions ON DELETE CASCADE,       -- of Fonadhoo's drawing
  drawing_id int REFERENCES drawings ON DELETE CASCADE,        -- empty: Fonadhoo
  houses jsonb,                                                -- the plots of the block, empty: the whole drawing
  name text NOT NULL,
  dx double precision NOT NULL, dy double precision NOT NULL,  -- in the numbers of that drawing
  metres real NOT NULL, off real NOT NULL,                     -- how far it moved, and how far off it looked
  drives int NOT NULL, days int NOT NULL,
  before jsonb, after jsonb,                                   -- the place of a whole drawing
  at timestamptz NOT NULL DEFAULT now(),
  moved_by bigint REFERENCES users ON DELETE SET NULL,
  undone_at timestamptz,
  free boolean NOT NULL DEFAULT false                          -- undone, but it may move again
);
INSERT INTO settings VALUES ('drives_move', 'true') ON CONFLICT DO NOTHING;
