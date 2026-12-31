-- 1.7.0: the name of a meter on the printed list, net meters with their second number, and what someone still has to look at.
ALTER TABLE meters ADD COLUMN list_name text;                      -- the "Reading list name". Only for people who may see meters
ALTER TABLE meters ADD COLUMN net boolean NOT NULL DEFAULT false;  -- counts what is used, and what is sent back
ALTER TABLE meters ADD COLUMN look text, ADD COLUMN looked text;   -- what is not clear, and what someone said is right
ALTER TABLE readings ADD COLUMN back numeric(15,4) CHECK (back >= 0);
CREATE OR REPLACE VIEW counted AS SELECT * FROM readings WHERE status = 'accepted' OR (status = 'check' AND late IS NULL);
ALTER TABLE meter_reading_visits ADD COLUMN back numeric(15,4);
-- "No, not the same house": a name on the list, and the house it is not.
CREATE TABLE meter_reading_other_house (
  name text NOT NULL, address_id text NOT NULL REFERENCES addresses(id) ON DELETE CASCADE,
  by_id bigint REFERENCES users(id) ON DELETE SET NULL, at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (name, address_id));
-- What the codes on the lists mean (D, B, BS, MSQ ...). The code stays as printed in "ctype". DM stands for numbers that start with DM.
CREATE TABLE meter_reading_codes (code text PRIMARY KEY, name text, category text);
INSERT INTO meter_reading_codes VALUES ('D','Domestic','Domestic'),('B','Business','Business');
ALTER TABLE meters ADD COLUMN code_name text, ADD COLUMN code_category text;  -- only for this meter, when it is not like the others with its code
