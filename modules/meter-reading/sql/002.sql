-- 1.5.0: a photo whose number is confirmed later, and a meter nobody could get to. Neither counts as a reading.
CREATE TABLE meter_reading_visits (
  id uuid PRIMARY KEY,                          -- made on the phone, so resending is safe
  meter_id bigint NOT NULL REFERENCES meters(id) ON DELETE CASCADE,
  month date NOT NULL CHECK (month = date_trunc('month', month)::date),
  kind text NOT NULL CHECK (kind IN ('photo','access')),
  value numeric(15,4),                          -- a number that was typed, but not confirmed
  photo_file text, guess text,                  -- what the app read from the photo, '' when it could not
  reason text, note text,
  lat double precision, lng double precision, accuracy_m real, no_location_reason text,
  taken_at timestamptz NOT NULL, received_at timestamptz NOT NULL DEFAULT now(),
  added_by bigint NOT NULL REFERENCES users,
  done_at timestamptz, done_by bigint REFERENCES users);
CREATE INDEX meter_reading_visit_open ON meter_reading_visits (meter_id, month) WHERE done_at IS NULL;
