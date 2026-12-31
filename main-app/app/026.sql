-- 2.17.0: Edit the map. What someone changes stays a draft that only they see, until they put it on the map.
CREATE TABLE map_drafts (
  user_id bigint NOT NULL REFERENCES users ON DELETE CASCADE,
  location_id int NOT NULL REFERENCES locations ON DELETE CASCADE,
  drawing_id int NOT NULL DEFAULT 0,                                     -- 0: the drawing of Fonadhoo
  changes jsonb NOT NULL, updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, location_id, drawing_id)
);
-- What was put on the map. names: the houses that lost their plot or became one with another, so that an older map can give them back.
CREATE TABLE map_edits (
  id serial PRIMARY KEY, location_id int NOT NULL REFERENCES locations ON DELETE CASCADE, drawing_id int,
  made_by bigint REFERENCES users ON DELETE SET NULL, at timestamptz NOT NULL DEFAULT now(), changes int NOT NULL, names jsonb NOT NULL DEFAULT '[]'
);
CREATE INDEX map_edits_at ON map_edits (location_id, at);
