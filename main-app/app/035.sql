-- 2.28.0: from which zoom the icon of a place is on the map (level). Empty: like the other places of its kind. The levels themselves are in the settings (icon_levels).
-- logo: its own picture in place of the icon of its kind, and how big it is there.
CREATE TABLE logos (code text PRIMARY KEY, picture bytea NOT NULL);
ALTER TABLE businesses
  ADD COLUMN level text,
  ADD COLUMN logo text REFERENCES logos,
  ADD COLUMN logo_size real NOT NULL DEFAULT 1 CHECK (logo_size BETWEEN 0.5 AND 3),
  DROP CONSTRAINT businesses_type_check,
  ADD CONSTRAINT businesses_type_check CHECK (type IN ('cafe','cornercafe','restaurant','takeaway','bakery','shop','cornershop','grocery','general','retail','supermarket','market','fish','plants','hardware','clothes','phones','electronics','furniture','fuel','garage','workshop','carpentry','tailor','laundry','salon','studio','pharmacy','guesthouse','gym','bank','power','utilities','boats','other','place'));
