-- 2.7.1: a road that was driven gets a better shape with every drive over it.
ALTER TABLE driven_roads ADD COLUMN first jsonb;                    -- as it was drawn by its first drive. Empty: never changed
ALTER TABLE driven_roads ADD COLUMN drives int NOT NULL DEFAULT 1;  -- how many drives its shape comes from
