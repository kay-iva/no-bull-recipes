ALTER TABLE recipes ADD COLUMN categories TEXT NOT NULL DEFAULT '[]';
ALTER TABLE recipes ADD COLUMN parent TEXT REFERENCES recipes(id);
ALTER TABLE recipes ADD COLUMN translator TEXT;
CREATE UNIQUE INDEX one_translation_per_language ON recipes(parent,language) WHERE parent IS NOT NULL AND status!='rejected';
