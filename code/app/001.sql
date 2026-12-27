-- Starting point for the first migration.
CREATE TYPE user_level AS ENUM ('basic','viewer','reader','editor','admin');
CREATE TYPE meter_kind AS ENUM ('electricity','water');

CREATE TABLE users (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  username text NOT NULL,
  password_hash text NOT NULL,
  level user_level NOT NULL DEFAULT 'basic',
  must_change_password boolean NOT NULL DEFAULT true,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX users_username ON users (lower(username));

CREATE TABLE sessions (
  token_hash bytea PRIMARY KEY,
  user_id bigint NOT NULL REFERENCES users ON DELETE CASCADE,
  expires_at timestamptz NOT NULL
);

CREATE TABLE map_versions (
  id int GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  file_name text NOT NULL,
  width numeric NOT NULL,
  height numeric NOT NULL,
  background jsonb NOT NULL,            -- shapes that are not clickable
  is_current boolean NOT NULL DEFAULT false,
  uploaded_by bigint REFERENCES users,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX one_current_map ON map_versions (is_current) WHERE is_current;

-- An address outlives map versions.
CREATE TABLE addresses (
  id text PRIMARY KEY,                  -- p0001, as in data/map.json
  name_en text,
  name_dv text,
  block text,
  plot_number text,
  unverified boolean NOT NULL DEFAULT true,
  is_address boolean NOT NULL DEFAULT true,
  search_text text NOT NULL DEFAULT '', -- normalised, written by the app
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE plot_shapes (
  map_version_id int NOT NULL REFERENCES map_versions ON DELETE CASCADE,
  address_id text NOT NULL REFERENCES addresses,
  points jsonb NOT NULL,
  fill text NOT NULL,
  PRIMARY KEY (map_version_id, address_id)
);

CREATE TABLE detail_fields (
  id int GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  label text NOT NULL,
  kind text NOT NULL CHECK (kind IN ('text','number','choice','date')),
  choices jsonb,
  position int NOT NULL,
  hidden boolean NOT NULL DEFAULT false
);

-- Private: only viewer, editor and admin may read this table through the API.
CREATE TABLE address_details (
  address_id text NOT NULL REFERENCES addresses,
  field_id int NOT NULL REFERENCES detail_fields,
  value text NOT NULL,
  PRIMARY KEY (address_id, field_id)
);

CREATE TABLE meters (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  address_id text NOT NULL REFERENCES addresses,
  kind meter_kind NOT NULL,
  label text NOT NULL,                  -- "First floor"
  meter_number text NOT NULL,
  active boolean NOT NULL DEFAULT true
);
CREATE UNIQUE INDEX meter_in_use ON meters (kind, meter_number) WHERE active;

CREATE TABLE readings (
  id uuid PRIMARY KEY,                  -- made on the phone, so resending is safe
  meter_id bigint NOT NULL REFERENCES meters,
  month date NOT NULL CHECK (month = date_trunc('month', month)::date),
  value numeric(14,3) NOT NULL CHECK (value >= 0),
  photo_file text NOT NULL,
  lat double precision,
  lng double precision,
  accuracy_m real,
  no_location_reason text,
  taken_at timestamptz NOT NULL,
  received_at timestamptz NOT NULL DEFAULT now(),
  read_by bigint NOT NULL REFERENCES users,
  flags text[] NOT NULL DEFAULT '{}',
  status text NOT NULL DEFAULT 'accepted' CHECK (status IN ('accepted','check','replaced')),
  CHECK ((lat IS NULL) = (lng IS NULL)),
  CHECK (lat IS NOT NULL OR no_location_reason IS NOT NULL)
);
CREATE UNIQUE INDEX one_accepted_reading ON readings (meter_id, month) WHERE status = 'accepted';

CREATE TABLE map_points (
  id int GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  label text NOT NULL,
  x numeric NOT NULL, y numeric NOT NULL,
  lat double precision NOT NULL, lng double precision NOT NULL
);

CREATE TABLE history (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  at timestamptz NOT NULL DEFAULT now(),
  user_id bigint REFERENCES users,
  action text NOT NULL,
  target text,
  before jsonb,
  after jsonb
);
CREATE INDEX history_at ON history (at DESC);
