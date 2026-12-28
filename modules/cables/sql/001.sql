-- Cables 1.2.0: main cables and lines to houses, how far a line is from the plots, levels and slope of pipes, cabinets, DP, catch pits and other points, and files that were brought in.
CREATE TABLE cables_files (
  id int GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name text NOT NULL,
  kind text NOT NULL,
  added_at timestamptz NOT NULL DEFAULT now(),
  added_by bigint REFERENCES users,
  removed_at timestamptz                                                -- taken back: its lines and points are hidden, not deleted
);
ALTER TABLE net_lines
  ADD COLUMN part text NOT NULL DEFAULT 'main' CHECK (part IN ('main','house')),
  ADD COLUMN side text CHECK (side IN ('left','middle','right')),
  ADD COLUMN gap numeric(6,2),                                          -- metres from the plots
  ADD COLUMN level_a numeric(7,3), ADD COLUMN level_b numeric(7,3),     -- metres: the bottom of the pipe at its first and last point
  ADD COLUMN slope numeric(6,3),                                        -- percent, down from the first to the last point, when the levels are not known
  ADD COLUMN house_id text REFERENCES addresses(id) ON DELETE SET NULL, -- the plot where a line to a house ends
  ADD COLUMN file_id int REFERENCES cables_files(id);
CREATE TABLE cables_points (
  id int GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  what text NOT NULL CHECK (what IN ('cabinet','dp','junction','pit','manhole','pump','valve')),
  planned boolean NOT NULL DEFAULT false,
  kind text NOT NULL CHECK (kind IN ('electricity','fiber','water','sewerage')),
  name text, note text, size text,
  top numeric(7,3), bottom numeric(7,3),                                -- metres: the cover and the bottom of a pit
  x numeric(8,1) NOT NULL, y numeric(8,1) NOT NULL,
  file_id int REFERENCES cables_files(id),
  removed boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by bigint REFERENCES users
);
-- Which lines moved when two houses became one, so that undoing it gives back exactly those.
CREATE TABLE cables_moves (
  merge bigint NOT NULL, line_id int NOT NULL REFERENCES net_lines(id) ON DELETE CASCADE, house text NOT NULL,
  PRIMARY KEY (merge, line_id, house)
);
