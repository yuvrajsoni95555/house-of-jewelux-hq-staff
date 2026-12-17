-- original_key and web_key are empty for pictures that already ship with the website.
CREATE TABLE photos (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE, site_path TEXT UNIQUE NOT NULL,
  original_key TEXT, web_key TEXT, checksum TEXT, width INTEGER, height INTEGER, original_bytes INTEGER, hidden_at TIMESTAMPTZ, created_by UUID REFERENCES users(id), created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (product_id, checksum), CHECK ((original_key IS NULL) = (web_key IS NULL)));
