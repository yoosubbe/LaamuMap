-- 2.29.0: a logo has two sizes: from far (logo_far) and close by (logo_size). From far it starts as small as the other icons.
ALTER TABLE businesses ADD COLUMN logo_far real NOT NULL DEFAULT 1 CHECK (logo_far BETWEEN 0.5 AND 3);
