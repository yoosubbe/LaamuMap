-- 2.10.0: extra details of a drawing (block numbers, dots, plot numbers, measures). Off for everyone until someone turns them on in Settings.
ALTER TABLE drawings ADD COLUMN details jsonb;                       -- [[kind, text, x, y, angle, size], ...] in the numbers of the drawing
INSERT INTO settings VALUES ('details_on', 'false') ON CONFLICT DO NOTHING;
