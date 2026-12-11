-- Copy child rows before dropping the old parent: D1 enforces cascading deletes.
CREATE TABLE recipes_new (
  id TEXT PRIMARY KEY, title TEXT NOT NULL, author TEXT NOT NULL,
  language TEXT NOT NULL CHECK(language IN ('en','de','ja','bg')),
  tags TEXT NOT NULL, ingredients TEXT NOT NULL, steps TEXT NOT NULL,
  servings INTEGER NOT NULL, minutes INTEGER NOT NULL,
  search TEXT NOT NULL, ingredient_search TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected')),
  created INTEGER NOT NULL DEFAULT (unixepoch()), published INTEGER,
  note TEXT NOT NULL DEFAULT '', review TEXT NOT NULL DEFAULT ''
);
INSERT INTO recipes_new (id,title,author,language,tags,ingredients,steps,servings,minutes,search,ingredient_search,status,created,published,note)
SELECT id,title,author,language,tags,ingredients,steps,servings,minutes,search,ingredient_search,status,created,published,note FROM recipes;
CREATE TABLE votes_new (recipe TEXT NOT NULL REFERENCES recipes_new(id) ON DELETE CASCADE, voter TEXT NOT NULL, value INTEGER NOT NULL CHECK(value IN (-1,1)), PRIMARY KEY(recipe,voter));
CREATE TABLE reports_new (recipe TEXT NOT NULL REFERENCES recipes_new(id) ON DELETE CASCADE, voter TEXT NOT NULL, created INTEGER NOT NULL DEFAULT (unixepoch()), PRIMARY KEY(recipe,voter));
INSERT INTO votes_new SELECT * FROM votes;
INSERT INTO reports_new SELECT * FROM reports;
DROP TABLE votes;
DROP TABLE reports;
DROP TABLE recipes;
ALTER TABLE recipes_new RENAME TO recipes;
ALTER TABLE votes_new RENAME TO votes;
ALTER TABLE reports_new RENAME TO reports;
CREATE INDEX recipes_status_published ON recipes(status,published DESC);
CREATE INDEX recipes_status_search ON recipes(status,search);
