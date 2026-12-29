-- The island of a list that waits for someone who may add meters. null: from before 1.11.0, for people with the right on all islands.
ALTER TABLE list_waiting ADD COLUMN isle int;
