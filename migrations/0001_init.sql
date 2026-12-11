CREATE TABLE IF NOT EXISTS recipes (
  id TEXT PRIMARY KEY, title TEXT NOT NULL, author TEXT NOT NULL,
  language TEXT NOT NULL CHECK(language IN ('en','de','ja')),
  tags TEXT NOT NULL, ingredients TEXT NOT NULL, steps TEXT NOT NULL,
  servings INTEGER NOT NULL, minutes INTEGER NOT NULL,
  search TEXT NOT NULL, ingredient_search TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected')),
  created INTEGER NOT NULL DEFAULT (unixepoch()), published INTEGER
);
CREATE INDEX IF NOT EXISTS recipes_status_published ON recipes(status,published DESC);
CREATE TABLE IF NOT EXISTS votes (
  recipe TEXT NOT NULL REFERENCES recipes(id) ON DELETE CASCADE,
  voter TEXT NOT NULL, value INTEGER NOT NULL CHECK(value IN (-1,1)), PRIMARY KEY(recipe,voter)
);
CREATE TABLE IF NOT EXISTS reports (
  recipe TEXT NOT NULL REFERENCES recipes(id) ON DELETE CASCADE,
  voter TEXT NOT NULL, created INTEGER NOT NULL DEFAULT (unixepoch()), PRIMARY KEY(recipe,voter)
);
