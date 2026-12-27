ALTER TABLE users ADD COLUMN rights text[] NOT NULL DEFAULT '{}';
UPDATE users SET rights = CASE level::text
  WHEN 'viewer' THEN '{details,meters}'::text[]
  WHEN 'reader' THEN '{meters,read}'::text[]
  WHEN 'editor' THEN '{details,edit,import,meters,read,check}'::text[]
  WHEN 'admin' THEN '{details,edit,import,meters,read,check,people,map,fields,history,settings}'::text[]
  ELSE '{}'::text[] END;

CREATE TABLE categories (
  id int GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name text NOT NULL,
  color text NOT NULL CHECK (color ~ '^#[0-9a-f]{6}$'),
  icon text NOT NULL DEFAULT 'pin',
  position int NOT NULL
);
CREATE UNIQUE INDEX category_name ON categories (lower(name));
INSERT INTO categories (name, color, icon, position) VALUES
  ('House','#fff3d6','home',1), ('Government office','#cfe0ff','gov',2), ('Mosque','#bfebdd','mosque',3), ('School','#ffd9b0','school',4),
  ('Health','#ffc9cf','health',5), ('Shop or business','#e3d2fa','shop',6), ('Sports or park','#d3edb0','ball',7), ('Landmark','#ffe27a','star',8),
  ('Utility','#cbd5dc','bolt',9), ('Graveyard','#d9d0c4','leaf',10), ('Empty land','#ffffff','empty',11);

ALTER TABLE addresses ADD COLUMN category_id int REFERENCES categories ON DELETE SET NULL,
  ADD COLUMN place_id text REFERENCES addresses,      -- this area is a part of that joined place
  ADD COLUMN is_place boolean NOT NULL DEFAULT false; -- a joined place has no plot of its own
CREATE INDEX address_place ON addresses (place_id);
-- Only where the name itself says it.
UPDATE addresses a SET category_id = c.id FROM categories c WHERE
  (c.name = 'Mosque' AND a.name_en ~* '^(mosque|masgid)') OR (c.name = 'School' AND a.name_en ~* '^pre ?school') OR
  (c.name = 'Sports or park' AND a.name_en ~* '^play ?ground') OR (c.name = 'Graveyard' AND a.name_en ~* '(grave ?yard|gaburusthan)');

ALTER TABLE detail_fields DROP CONSTRAINT detail_fields_kind_check;
ALTER TABLE detail_fields ADD CONSTRAINT detail_fields_kind_check CHECK (kind IN ('text','number','choice','date','phone'));
UPDATE detail_fields SET kind = 'phone' WHERE label = 'Owner number' AND kind = 'text';

CREATE TABLE settings (key text PRIMARY KEY, value jsonb NOT NULL);
INSERT INTO settings VALUES ('public', 'false'), ('reading_colors', '{"done":"#a9e3c6","partly":"#ffd873","todo":"#ffffff"}');

DROP INDEX one_accepted_reading;
CREATE INDEX reading_month ON readings (month, meter_id) WHERE status <> 'replaced';
