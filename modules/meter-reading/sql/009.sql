-- 1.13.0: the buttons Dashboard and Test mode have rights of their own. Everyone who reads or sees everyone gets the first, who has the settings gets the second.
SELECT split_right('{read,meter-reading.all,check,assign,meter-reading.report}', 'meter-reading.dash'), split_right('{settings}', 'meter-reading.test');
-- The colours the owner chose: to read is red, to confirm blue, no access yellow, done green. They can still be changed.
UPDATE settings SET value = value || '{"todo":"#f59a90","confirm":"#93bdf3","partly":"#93bdf3","access":"#ffdb70","done":"#97d5ae"}'::jsonb WHERE key = 'reading_colors';
-- He asked to start in test mode. Only where meters were read before, so a new map starts normally. Someone switches it off in the app.
INSERT INTO settings(key, value) SELECT 'meter-reading.test', jsonb_build_object('on', true, 'since', to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'), 'by', 'the update') WHERE EXISTS (SELECT 1 FROM readings)
  ON CONFLICT (key) DO UPDATE SET value = excluded.value WHERE NOT coalesce((settings.value->>'on')::boolean, false);
