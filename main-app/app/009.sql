-- 2.0.0: LaamuMaps. Locations, rights of modules, and which module wrote a line of the history.
CREATE TABLE locations (
  id int PRIMARY KEY,
  name text NOT NULL,
  position int NOT NULL
);
INSERT INTO locations VALUES (1, 'Fonadhoo', 1);
ALTER TABLE history ADD COLUMN module text;                              -- null: the main app, or a line from before 2.0.0

-- Modules ask this, never the column itself. Later it can also look at the location.
CREATE FUNCTION may(who bigint, what text) RETURNS boolean LANGUAGE sql STABLE AS
  $$ SELECT EXISTS (SELECT 1 FROM public.users WHERE id = who AND active AND what = ANY (rights)) $$;

-- "Import from Excel" was one right for two things. Everyone keeps exactly what they could do.
UPDATE users SET rights = rights || '{prelist}'::text[] WHERE 'import' = ANY (rights) AND NOT 'prelist' = ANY (rights);
-- Everyone who signs in could see the underground lines.
UPDATE users SET rights = rights || '{seelines}'::text[] WHERE NOT 'seelines' = ANY (rights);

INSERT INTO settings VALUES
  ('modules_off', '[]'),                                                 -- modules that are switched off. Their data stays.
  ('rights_known', '["details","edit","import","photos","addphotos","meters","addmeters","read","check","assign","prelist","people","map","seelines","lines","fields","history","settings"]')
ON CONFLICT DO NOTHING;
UPDATE settings SET value = jsonb_set(value, '{title}', '"LaamuMaps"') WHERE key = 'signin' AND value->>'title' = 'Fonadhoo address map';
