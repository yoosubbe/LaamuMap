-- 1.2.0: every meter has its own contact number, and can belong to a business in the house.
ALTER TABLE meters ADD COLUMN phone text;
ALTER TABLE meters ADD COLUMN business bigint REFERENCES businesses(id) ON DELETE SET NULL;
-- What moved when two houses became one, so that undoing it gives back exactly that.
CREATE TABLE meter_reading_moves(
  merge bigint NOT NULL, meter_id bigint NOT NULL REFERENCES meters(id) ON DELETE CASCADE, house text NOT NULL,
  label text, fee boolean NOT NULL, business bigint, new_label text, new_fee boolean NOT NULL,
  PRIMARY KEY(merge, meter_id, house));
