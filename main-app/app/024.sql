-- 2.15.0: Statistics. Only counts are kept. For visitors: no name, no internet address, no place, nothing they searched or opened.
CREATE TABLE devices (
  id bigserial PRIMARY KEY,
  key_hash bytea NOT NULL UNIQUE,                                        -- of a random number in a cookie. The number itself is not kept
  kind text NOT NULL,                                                    -- iPhone, Android phone, Windows computer ...
  name text, system text, browser text, screen text, version text,
  home boolean NOT NULL DEFAULT false,                                   -- opened from the Home Screen
  user_id bigint REFERENCES users ON DELETE SET NULL,                    -- only for someone who is signed in
  first_at timestamptz NOT NULL DEFAULT now(),
  last_at timestamptz NOT NULL DEFAULT now(),
  here_until timestamptz,                                                -- inside until then, unless it is heard of again
  v_day date, v_secs int NOT NULL DEFAULT 0, v_acts int NOT NULL DEFAULT 0, v_signed boolean NOT NULL DEFAULT false -- the visit that goes on
);
CREATE INDEX devices_last ON devices (last_at);
CREATE TABLE device_days (
  device_id bigint NOT NULL REFERENCES devices ON DELETE CASCADE, day date NOT NULL,
  visits int NOT NULL DEFAULT 0, secs int NOT NULL DEFAULT 0, hits int NOT NULL DEFAULT 0, sent bigint NOT NULL DEFAULT 0, got bigint NOT NULL DEFAULT 0,
  PRIMARY KEY (device_id, day)
);
CREATE INDEX device_days_day ON device_days (day);
-- Totals of a day, apart for visitors and for people who are signed in. They stay when a device is forgotten.
CREATE TABLE visit_days (
  day date NOT NULL, signed boolean NOT NULL, visits int NOT NULL DEFAULT 0, secs bigint NOT NULL DEFAULT 0,
  b0 int NOT NULL DEFAULT 0, b1 int NOT NULL DEFAULT 0, b2 int NOT NULL DEFAULT 0, b3 int NOT NULL DEFAULT 0, b4 int NOT NULL DEFAULT 0, b5 int NOT NULL DEFAULT 0, -- how long: to 30 s, 2, 5, 15, 30 minutes, longer
  house int NOT NULL DEFAULT 0, search int NOT NULL DEFAULT 0, way int NOT NULL DEFAULT 0, share int NOT NULL DEFAULT 0,
  PRIMARY KEY (day, signed)
);
CREATE TABLE hit_hours (
  day date NOT NULL, hour smallint NOT NULL, hits int NOT NULL DEFAULT 0, failed int NOT NULL DEFAULT 0, sent bigint NOT NULL DEFAULT 0, got bigint NOT NULL DEFAULT 0,
  s_map bigint NOT NULL DEFAULT 0, s_photo bigint NOT NULL DEFAULT 0, s_app bigint NOT NULL DEFAULT 0, s_other bigint NOT NULL DEFAULT 0, -- what the sent data was
  top bigint NOT NULL DEFAULT 0,                                         -- the most that was sent in one minute
  PRIMARY KEY (day, hour)
);
-- The server itself, every hour: averages and the highest. Empty = could not be read on this server.
CREATE TABLE server_hours (
  day date NOT NULL, hour smallint NOT NULL, n int NOT NULL DEFAULT 0, cpu real, cpu_top real, load real, load_top real, -- cpu: 0 to 100, of all cores
  mem bigint, mem_top bigint, disk bigint, up bigint NOT NULL DEFAULT 0, down bigint NOT NULL DEFAULT 0, up_top bigint NOT NULL DEFAULT 0, down_top bigint NOT NULL DEFAULT 0, -- up_top: the most in one minute
  PRIMARY KEY (day, hour)
);
