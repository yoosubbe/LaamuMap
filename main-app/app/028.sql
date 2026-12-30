-- 2.20.0: every button of the menu has a right of its own, and one person can have single ticks that differ from their groups.

-- Single ticks of one person, by island: give or take away. They win over the groups.
CREATE TABLE user_changes (
  user_id bigint NOT NULL REFERENCES users ON DELETE CASCADE,
  what text NOT NULL,
  isle int NOT NULL REFERENCES locations ON DELETE CASCADE,
  give boolean NOT NULL,
  PRIMARY KEY (user_id, what, isle)
);
-- What such a person has, all together. The app writes it again after every change of people, groups, islands and modules. isle 0: every island.
CREATE TABLE user_has (
  user_id bigint NOT NULL REFERENCES users ON DELETE CASCADE,
  what text NOT NULL,
  isle int NOT NULL,
  PRIMARY KEY (user_id, what, isle)
);
ALTER TABLE users ADD COLUMN changed boolean NOT NULL DEFAULT false;

CREATE OR REPLACE FUNCTION may(who bigint, what text, isle int) RETURNS boolean LANGUAGE sql STABLE AS
  $$ SELECT EXISTS (SELECT 1 FROM public.users u WHERE u.id = $1 AND u.active AND CASE
       WHEN u.changed THEN EXISTS (SELECT 1 FROM public.user_has h WHERE h.user_id = u.id AND h.what = $2 AND (h.isle = 0 OR h.isle = $3))
       WHEN NOT u.by_groups THEN $2 = ANY (u.rights)
       ELSE EXISTS (SELECT 1 FROM public.group_people p JOIN public.people_groups g ON g.id = p.group_id
         WHERE p.user_id = u.id AND $2 = ANY (g.rights) AND (g.isles IS NULL OR $3 = ANY (g.isles))) END) $$;
CREATE OR REPLACE FUNCTION may_somewhere(who bigint, what text) RETURNS boolean LANGUAGE sql STABLE AS
  $$ SELECT EXISTS (SELECT 1 FROM public.users u WHERE u.id = $1 AND u.active AND CASE
       WHEN u.changed THEN EXISTS (SELECT 1 FROM public.user_has h WHERE h.user_id = u.id AND h.what = $2)
       WHEN NOT u.by_groups THEN $2 = ANY (u.rights)
       ELSE EXISTS (SELECT 1 FROM public.group_people p JOIN public.people_groups g ON g.id = p.group_id
         WHERE p.user_id = u.id AND $2 = ANY (g.rights) AND (g.isles IS NULL OR cardinality(g.isles) > 0)) END) $$;

-- Everyone, and every group, that has one of the old rights also gets the new one. Modules use it too when they split a right.
CREATE FUNCTION split_right(old text[], fresh text) RETURNS void LANGUAGE sql AS $$
  UPDATE public.users SET rights = rights || fresh WHERE rights && old AND NOT fresh = ANY (rights);
  UPDATE public.people_groups SET rights = rights || fresh WHERE rights && old AND NOT fresh = ANY (rights);
  INSERT INTO public.user_changes(user_id, what, isle, give) SELECT DISTINCT user_id, fresh, isle, give FROM public.user_changes
    WHERE what = ANY (old) AND (give OR cardinality(old) = 1) ON CONFLICT DO NOTHING;
$$;

-- "House details" was in the menu of everyone who may edit something of a house or see its details, and of everyone who has the module that adds lines to a house.
SELECT split_right('{edit,details,photos,addphotos}', 'house');
SELECT split_right('{meters,addmeters,meter-reading.edit,meter-reading.move,meter-reading.delete,read,check,assign,meter-reading.all,prelist,settings,fields}', 'house')
  WHERE NOT coalesce((SELECT value ? 'meter-reading' FROM settings WHERE key = 'modules_off'), false);
SELECT split_right('{edit}', 'names'), split_right('{edit}', 'requests'), split_right('{photos}', 'approve'), split_right('{map}', 'editmap');
-- These two count only for the whole map, so a group with chosen islands did not have their buttons.
UPDATE users SET rights = rights || '{position,collect}'::text[] WHERE 'map' = ANY (rights);
UPDATE people_groups SET rights = rights || '{position,collect}'::text[] WHERE 'map' = ANY (rights) AND isles IS NULL;
