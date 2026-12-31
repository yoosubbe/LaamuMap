-- 2.11.0: on some drawings the drives move blocks by themselves. Every move is in the list and can be undone.
ALTER TABLE drawings ADD COLUMN auto boolean NOT NULL DEFAULT false;      -- small corrections are made without asking
ALTER TABLE map_moves ADD COLUMN auto boolean NOT NULL DEFAULT false;     -- nobody was asked for this move
