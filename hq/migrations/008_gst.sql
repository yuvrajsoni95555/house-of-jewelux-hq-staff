ALTER TABLE products ADD COLUMN hsn TEXT, ADD COLUMN gst_percent NUMERIC CHECK (gst_percent > 0 AND gst_percent <= 40);
ALTER TABLE customers ADD COLUMN address TEXT, ADD COLUMN state TEXT, ADD COLUMN pin_code TEXT, ADD COLUMN gstin TEXT;

-- Issued papers never change: data is a full copy of what was printed. A mistake is corrected with a credit note.
CREATE TABLE tax_counters (series TEXT PRIMARY KEY, last INTEGER NOT NULL);
CREATE TABLE tax_documents (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), kind TEXT NOT NULL CHECK (kind IN ('invoice','credit_note')), number TEXT UNIQUE NOT NULL CHECK (length(number) <= 16), issued_on DATE NOT NULL,
  order_id UUID NOT NULL REFERENCES orders(id), return_id UUID UNIQUE REFERENCES returns(id), data JSONB NOT NULL, created_by UUID REFERENCES users(id), created_at TIMESTAMPTZ NOT NULL DEFAULT now());
CREATE UNIQUE INDEX tax_documents_one_per_order ON tax_documents(order_id, kind) WHERE return_id IS NULL;
CREATE INDEX tax_documents_issued_idx ON tax_documents(issued_on);
CREATE FUNCTION tax_documents_insert_only() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'tax_documents is insert-only'; END $$;
CREATE TRIGGER tax_documents_no_change BEFORE UPDATE OR DELETE OR TRUNCATE ON tax_documents FOR EACH STATEMENT EXECUTE FUNCTION tax_documents_insert_only();
