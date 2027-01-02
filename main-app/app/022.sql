-- 2.12.0: Gan and the nine islands are open to everyone, with a note that they are drafts. Places with a pin, outside of every house.
ALTER TABLE locations ADD COLUMN exact boolean NOT NULL DEFAULT false;            -- a person looked at the position and says that it is right. Until then people read that it may not be
UPDATE locations SET exact = true WHERE id = 1;
UPDATE locations SET shown = true WHERE name IN ('Gan', 'Isdhoo', 'Kalaidhoo', 'Dhabidhoo', 'Maabaidhoo', 'Mundhoo', 'Maamendhoo', 'Hithadhoo', 'Kunahandhoo', 'Maavah');
-- A business in a house has address_id. One that stands by itself has its island, and the drawing it lies on, so that it moves along.
ALTER TABLE businesses
  ALTER COLUMN address_id DROP NOT NULL,
  ADD COLUMN location_id int REFERENCES locations,
  ADD COLUMN drawing_id int REFERENCES drawings ON DELETE SET NULL,
  DROP CONSTRAINT businesses_type_check,
  ADD CONSTRAINT businesses_type_check CHECK (type IN ('shop','cafe','restaurant','other','place')),   -- place: not a business, such as a jetty
  ADD CONSTRAINT businesses_somewhere CHECK (address_id IS NOT NULL OR location_id IS NOT NULL AND x IS NOT NULL AND NOT whole);
