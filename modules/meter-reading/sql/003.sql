-- 1.6.0: a meter can be without a house, and adding, editing, moving and deleting are rights of their own.
ALTER TABLE meters ALTER COLUMN address_id DROP NOT NULL;
-- Who could add and change meters keeps all of it.
UPDATE users SET rights = rights || ARRAY(SELECT x FROM unnest('{meter-reading.edit,meter-reading.move,meter-reading.delete}'::text[]) x WHERE NOT x = ANY(rights)) WHERE 'addmeters' = ANY(rights);
