-- 2.9.0: draft roads that the drives correct, widths by hand, parts of a drawing that move after a question, rides of visitors.
ALTER TABLE driven_roads ADD COLUMN spots jsonb;                     -- [[lat, lng, width or 0, drives one way, drives the other way]] about every 40 m
ALTER TABLE driven_roads ADD COLUMN hand boolean NOT NULL DEFAULT false;   -- a person set the width
UPDATE driven_roads r SET hand=true WHERE EXISTS(SELECT 1 FROM history h WHERE h.action='Width of a drawn road changed' AND h.target='Road '||r.id);
CREATE TABLE road_widths (                                           -- widths by hand for pieces of the open map
  id int GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  points jsonb NOT NULL,                                             -- [[lat, lng], ...] as the open map had it first
  width real NOT NULL,
  added_by bigint REFERENCES users ON DELETE SET NULL,
  added_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE map_moves ADD COLUMN shape jsonb;                        -- parts of a drawing that moved, turned or stretched, in the numbers of that drawing
-- Pieces of rides. Only the day is known: no person, no phone, no address, no time, and nothing that says which pieces belong together.
CREATE TABLE public_rides (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  day date NOT NULL,
  track jsonb NOT NULL,                                              -- [[lat, lng], ...]
  metres int NOT NULL
);
