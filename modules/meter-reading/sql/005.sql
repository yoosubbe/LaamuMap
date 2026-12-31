-- 1.8.0: test mode. What is read while testing stands here, apart from the real readings, and never counts.
CREATE TABLE meter_reading_tests (
  id uuid PRIMARY KEY,                          -- made on the phone, so resending is safe
  meter_id bigint NOT NULL REFERENCES meters(id) ON DELETE CASCADE,
  month date NOT NULL CHECK (month = date_trunc('month', month)::date),
  kind text NOT NULL CHECK (kind IN ('read','photo','access')),
  value numeric(15,4), back numeric(15,4), was numeric(15,4), edited_at timestamptz,
  photo_file text, guess text, reason text, note text,
  lat double precision, lng double precision, accuracy_m real, no_location_reason text,
  taken_at timestamptz NOT NULL, received_at timestamptz NOT NULL DEFAULT now(),
  added_by bigint NOT NULL REFERENCES users,
  done_at timestamptz);                         -- something newer took its place, or it was removed
CREATE INDEX meter_reading_test_open ON meter_reading_tests (meter_id, month) WHERE done_at IS NULL;
