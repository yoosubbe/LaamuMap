-- 2.1.0: businesses in the houses, names of the roads, blocks that were divided, two houses that are one.

-- An id that was used once is never given to another house, also after a house went into another one.
CREATE TABLE gone_ids (id text PRIMARY KEY, at timestamptz NOT NULL DEFAULT now());
CREATE FUNCTION keep_gone_id() RETURNS trigger LANGUAGE plpgsql AS
  $$ BEGIN INSERT INTO public.gone_ids(id) VALUES (OLD.id) ON CONFLICT DO NOTHING; RETURN OLD; END $$;
CREATE TRIGGER address_gone AFTER DELETE ON addresses FOR EACH ROW EXECUTE FUNCTION keep_gone_id();

ALTER TABLE addresses ADD COLUMN also text[] NOT NULL DEFAULT '{}';          -- other names that were on the map; search finds them, for everyone

CREATE TABLE businesses (
  id int GENERATED ALWAYS AS IDENTITY PRIMARY KEY,                           -- never used again
  address_id text NOT NULL REFERENCES addresses,
  name_en text, name_dv text,
  also text[] NOT NULL DEFAULT '{}',                                         -- what people call it. Found by search, not on the map
  type text NOT NULL DEFAULT 'shop' CHECK (type IN ('shop','cafe','restaurant','other')),
  whole boolean NOT NULL DEFAULT false,                                      -- the whole place gets the colour
  x double precision, y double precision,                                    -- where it is; of a whole place the entrance
  public boolean NOT NULL DEFAULT true,
  phone text, week text, friday text, note text,                             -- hours as in "shops"
  added_by bigint REFERENCES users ON DELETE SET NULL,
  added_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (name_en IS NOT NULL OR name_dv IS NOT NULL),
  CHECK ((x IS NULL) = (y IS NULL)), CHECK (whole OR x IS NOT NULL)
);
CREATE INDEX business_house ON businesses (address_id);

CREATE TABLE roads (
  id int GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name_en text, name_dv text,
  spots jsonb NOT NULL,                                                      -- where the name stands: [[x, y, turn], ...]
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (name_en IS NOT NULL OR name_dv IS NOT NULL)
);

-- A block that its owner divided. "whole" is the shape before, so the parts can be joined again.
CREATE TABLE block_splits (
  id int GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  address_id text NOT NULL,                                                  -- the block, and now its first part
  parts jsonb NOT NULL,                                                      -- [{ id, points }], the first one is the block itself
  lines jsonb NOT NULL,                                                      -- [[x1, y1, x2, y2], ...]
  whole jsonb NOT NULL,
  made_by bigint REFERENCES users ON DELETE SET NULL,
  at timestamptz NOT NULL DEFAULT now(),
  joined_at timestamptz
);

-- Two houses with almost the same name that became one. "saved" is what Undo needs.
CREATE TABLE merges (
  id int GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  address_id text NOT NULL,                                                  -- the house that is left
  saved jsonb NOT NULL,
  made_by bigint REFERENCES users ON DELETE SET NULL,
  at timestamptz NOT NULL DEFAULT now(),
  undone_at timestamptz
);
CREATE INDEX merge_house ON merges (address_id) WHERE undone_at IS NULL;
CREATE TABLE not_same (a text NOT NULL, b text NOT NULL, by_id bigint REFERENCES users ON DELETE SET NULL, at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (a, b), CHECK (a < b));
