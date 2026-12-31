-- 1.14.0: the button My reading list has a right of its own. Everyone who reads gets it.
SELECT split_right('{read}', 'meter-reading.view');
-- Someone asks a friend to read a part of their list this month. The friend accepts or rejects.
CREATE TABLE meter_reading_asks (
  id bigserial PRIMARY KEY,
  month date NOT NULL,
  from_user bigint NOT NULL REFERENCES users ON DELETE CASCADE,
  to_user bigint NOT NULL REFERENCES users ON DELETE CASCADE,
  meters bigint[] NOT NULL,
  words text NOT NULL DEFAULT '',
  state text NOT NULL DEFAULT 'waiting' CHECK (state IN ('waiting', 'accepted', 'rejected', 'back')),
  asked_at timestamptz NOT NULL DEFAULT now(),
  answered_at timestamptz
);
CREATE INDEX meter_reading_asks_to ON meter_reading_asks (to_user, month);
CREATE INDEX meter_reading_asks_from ON meter_reading_asks (from_user, month);
-- "Houses" shows every house with its meters. Who only reads does not have it any more. The owner can tick it again.
-- Someone who reads through a group, and does more on some islands by single ticks, keeps the button on those islands.
INSERT INTO user_changes(user_id, what, isle, give)
  SELECT DISTINCT c.user_id, 'meter-reading.houses', c.isle, true FROM user_changes c JOIN group_people p ON p.user_id = c.user_id JOIN people_groups g ON g.id = p.group_id
  WHERE c.give AND c.what = ANY ('{meter-reading.edit,meter-reading.move,meter-reading.delete,prelist,addmeters,assign,check,meter-reading.all,meter-reading.report,settings}')
    AND g.rights @> '{read,meter-reading.houses}' AND (g.isles IS NULL OR c.isle = ANY (g.isles)) ON CONFLICT DO NOTHING;
DELETE FROM user_changes c WHERE c.what = 'meter-reading.houses' AND c.give
  AND NOT EXISTS (SELECT 1 FROM user_changes x WHERE x.user_id = c.user_id AND x.give AND x.isle = c.isle AND x.what = ANY ('{meter-reading.edit,meter-reading.move,meter-reading.delete,prelist,addmeters,assign,check,meter-reading.all,meter-reading.report,settings}'))
  AND (EXISTS (SELECT 1 FROM user_changes x WHERE x.user_id = c.user_id AND x.give AND x.what = 'read')
    OR EXISTS (SELECT 1 FROM group_people p JOIN people_groups g ON g.id = p.group_id WHERE p.user_id = c.user_id AND 'read' = ANY (g.rights))
    OR EXISTS (SELECT 1 FROM users u WHERE u.id = c.user_id AND NOT u.by_groups AND 'read' = ANY (u.rights)))
  AND NOT EXISTS (SELECT 1 FROM group_people p JOIN people_groups g ON g.id = p.group_id WHERE p.user_id = c.user_id AND g.rights && '{meter-reading.edit,meter-reading.move,meter-reading.delete,prelist,addmeters,assign,check,meter-reading.all,meter-reading.report,settings}')
  AND NOT EXISTS (SELECT 1 FROM users u WHERE u.id = c.user_id AND NOT u.by_groups AND u.rights && '{meter-reading.edit,meter-reading.move,meter-reading.delete,prelist,addmeters,assign,check,meter-reading.all,meter-reading.report,settings}');
UPDATE users SET rights = array_remove(rights, 'meter-reading.houses')
  WHERE 'read' = ANY (rights) AND NOT rights && '{meter-reading.edit,meter-reading.move,meter-reading.delete,prelist,addmeters,assign,check,meter-reading.all,meter-reading.report,settings}';
UPDATE people_groups SET rights = array_remove(rights, 'meter-reading.houses')
  WHERE 'read' = ANY (rights) AND NOT rights && '{meter-reading.edit,meter-reading.move,meter-reading.delete,prelist,addmeters,assign,check,meter-reading.all,meter-reading.report,settings}';
