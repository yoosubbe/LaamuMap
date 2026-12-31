-- 2.30.0: a fourth mark for a plot, green zone.
ALTER TABLE addresses DROP CONSTRAINT addresses_mark_check;
ALTER TABLE addresses ADD CONSTRAINT addresses_mark_check CHECK (mark IN ('live','build','empty','zone'));
