-- 1.9.0: electricity counts whole units only. What stands after the dot is cut off, never rounded, whichever way a number comes in.
-- Readings that were saved before keep what they have.
CREATE FUNCTION meter_reading_whole() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN
  IF (NEW.value IS NOT NULL AND NEW.value <> trunc(NEW.value) OR NEW.back IS NOT NULL AND NEW.back <> trunc(NEW.back)) AND EXISTS (SELECT 1 FROM meters WHERE id = NEW.meter_id AND kind = 'electricity') THEN
    IF TG_OP = 'INSERT' OR NEW.value IS DISTINCT FROM OLD.value THEN NEW.value := trunc(NEW.value); END IF;
    IF TG_OP = 'INSERT' OR NEW.back IS DISTINCT FROM OLD.back THEN NEW.back := trunc(NEW.back); END IF;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER meter_reading_whole BEFORE INSERT OR UPDATE OF value, back ON readings FOR EACH ROW EXECUTE FUNCTION meter_reading_whole();
CREATE TRIGGER meter_reading_whole BEFORE INSERT OR UPDATE OF value, back ON meter_reading_visits FOR EACH ROW EXECUTE FUNCTION meter_reading_whole();
CREATE TRIGGER meter_reading_whole BEFORE INSERT OR UPDATE OF value, back ON meter_reading_tests FOR EACH ROW EXECUTE FUNCTION meter_reading_whole();
-- The small picture of a number and what a person confirmed, to train the reader with later. No house, no meter number, no name.
-- id: the reading (or the test reading) it came with. saw: what the app read in it, null when it was not clear.
CREATE TABLE meter_reading_samples (id uuid PRIMARY KEY, kind text NOT NULL, number numeric NOT NULL, saw numeric, file text NOT NULL, test boolean NOT NULL DEFAULT false, created_at timestamptz NOT NULL DEFAULT now());
