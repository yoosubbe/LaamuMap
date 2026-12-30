-- 2.26.0: what moved by itself waits until somebody approves it. It stays in the list of changes after that.
ALTER TABLE map_moves ADD COLUMN approved_at timestamptz, ADD COLUMN approved_by bigint REFERENCES users ON DELETE SET NULL;
