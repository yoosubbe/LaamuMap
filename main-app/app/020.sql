-- 2.10.1: names that were compared with a map of another source. src says which one. how stays as it was; for a name from an older drawing it means nothing.
ALTER TABLE names_to_check ADD COLUMN src text;
