-- 2.2.0: houses are marked as lived in, under construction or empty.
ALTER TABLE addresses ADD COLUMN mark text CHECK (mark IN ('live','build','empty'));
-- The box "Status" in the address details said the same. Its answers become the marks. The answers themselves stay, only the box is no longer shown.
WITH f AS (SELECT id FROM detail_fields WHERE label='Status' AND kind='choice' AND NOT hidden AND choices <@ '["Occupied","Empty","Under construction"]'::jsonb)
UPDATE addresses a SET mark=CASE d.value WHEN 'Occupied' THEN 'live' WHEN 'Empty' THEN 'empty' ELSE 'build' END FROM address_details d JOIN f ON f.id=d.field_id WHERE d.address_id=a.id AND d.value IN ('Occupied','Empty','Under construction');
UPDATE detail_fields SET hidden=true WHERE label='Status' AND kind='choice' AND NOT hidden AND choices <@ '["Occupied","Empty","Under construction"]'::jsonb;
-- No purple.
UPDATE categories SET color='#bfe0f0' WHERE lower(color)='#e3d2fa';
