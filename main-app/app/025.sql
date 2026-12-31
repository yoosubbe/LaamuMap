-- 2.16.0: the pieces of the map that visitors get. Only counts for each day, not who.
CREATE TABLE piece_days (
  day date PRIMARY KEY,
  sent int NOT NULL DEFAULT 0, bytes bigint NOT NULL DEFAULT 0,          -- pieces that went over the line, and their data
  saved int NOT NULL DEFAULT 0,                                          -- pieces that a phone still had itself
  slow int NOT NULL DEFAULT 0,                                           -- how often somebody took pieces so fast that the server made it slow
  stopped int NOT NULL DEFAULT 0                                         -- how often somebody asked for the whole map as a file
);
