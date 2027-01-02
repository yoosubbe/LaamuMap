-- 2.19.0: which island. Only the island, never a place. isle: the island where the device was last, 0 = none of our islands, empty = not known.
-- There is only the last one, no list of where a device has been, and the device list does not show it.
ALTER TABLE devices ADD COLUMN isle int, ADD COLUMN isle_day date;
ALTER TABLE devices ADD COLUMN v_isles jsonb NOT NULL DEFAULT '{}';      -- seconds on the map of each island, only for the visit that goes on
-- Which map people look at. Only counts for each day, not who.
CREATE TABLE isle_days (
  day date NOT NULL, location_id int NOT NULL, visits int NOT NULL DEFAULT 0, secs bigint NOT NULL DEFAULT 0,
  PRIMARY KEY (day, location_id)
);
