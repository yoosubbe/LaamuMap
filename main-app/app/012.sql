-- 2.4.0: blocks drawn by driving around them. A trial: they stay beside the map and change nothing on it.
-- Never sent to people who may not change the map.
CREATE TABLE drawn_blocks (
  id int GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  corners jsonb NOT NULL,                       -- [[lat, lng], ...] of the block itself
  track jsonb NOT NULL,                         -- [[lat, lng], ...] where was driven
  road real NOT NULL,                           -- how wide the road was taken, in metres
  added_by bigint REFERENCES users ON DELETE SET NULL,
  added_at timestamptz NOT NULL DEFAULT now(),
  changed_at timestamptz
);
