-- 2.24.0: steps for each island. A row only when a person said something about a step: 'none' (nothing is changed), 'work' (the app works on it) or 'ok' (checked: every change waits for a yes).
CREATE TABLE island_steps (
  location_id int NOT NULL REFERENCES locations ON DELETE CASCADE,
  step text NOT NULL CHECK (step IN ('drawing', 'points', 'roads', 'blocks')),
  state text NOT NULL CHECK (state IN ('none', 'work', 'ok')),
  set_by bigint REFERENCES users ON DELETE SET NULL,
  at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (location_id, step)
);
-- May the map of this island adjust by itself? null: nobody chose, so it is as before (blocks: drawings.auto, roads: yes).
ALTER TABLE locations ADD COLUMN auto boolean;
-- The shape of driven roads. mark: the shape of the last line in the list. held: put back by a person, or waiting: it only changes after a yes. wish: what the drives say instead.
ALTER TABLE driven_roads ADD COLUMN mark jsonb, ADD COLUMN held boolean NOT NULL DEFAULT false, ADD COLUMN wish jsonb, ADD COLUMN wish_no int;
CREATE TABLE road_changes (
  id int GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  road_id int NOT NULL REFERENCES driven_roads ON DELETE CASCADE,
  location_id int REFERENCES locations ON DELETE SET NULL,
  name text,
  metres real NOT NULL,
  drives int NOT NULL,
  before jsonb NOT NULL,
  after jsonb NOT NULL,
  at timestamptz NOT NULL DEFAULT now(),
  changed_by bigint REFERENCES users ON DELETE SET NULL,          -- null: by itself
  undone_at timestamptz
);
CREATE INDEX road_changes_road ON road_changes (road_id);
