-- Tables of a module start with its id. A house that is removed from the app takes its star along.
CREATE TABLE example_stars (
  address_id text PRIMARY KEY REFERENCES addresses(id) ON DELETE CASCADE,
  note text NOT NULL DEFAULT '',
  user_id int REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
