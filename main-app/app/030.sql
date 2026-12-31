-- 2.23.0: a drawing bends until it lies where people really stood and drove. fitting.js works it out, fit.js saves it.
ALTER TABLE drawings ADD COLUMN fit boolean NOT NULL DEFAULT true;      -- bends by itself. Off after someone went back
ALTER TABLE map_moves ADD COLUMN fit jsonb;                             -- the bend, in metres on that drawing: { s, W, B }. The way back is worked out from it
ALTER TABLE place_points ADD COLUMN was real;                           -- how many metres the drawing was off when the point was set. Empty: from before 2.23.0
