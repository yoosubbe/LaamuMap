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
