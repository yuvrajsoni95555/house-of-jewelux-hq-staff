ALTER TABLE products ADD COLUMN kind TEXT, ADD COLUMN collection TEXT CHECK (collection IN ('men','women')),
  ADD COLUMN image TEXT, ADD COLUMN image_thumb TEXT, ADD COLUMN image_scene TEXT;
