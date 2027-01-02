-- 1.4.0: "All lines" has a right of its own. It was there for people who may draw lines or change the map, and they keep it.
SELECT split_right('{map,lines}', 'cables.all');
