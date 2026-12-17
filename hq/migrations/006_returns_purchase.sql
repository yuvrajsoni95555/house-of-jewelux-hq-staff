CREATE TABLE returns (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), order_item_id UUID NOT NULL REFERENCES order_items(id), quantity INTEGER NOT NULL CHECK (quantity > 0), reason TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'requested' CHECK (status IN ('requested','approved','received','refunded','rejected')), refund_paise INTEGER NOT NULL CHECK (refund_paise >= 0),
  refund_reference TEXT UNIQUE, refunded_at TIMESTAMPTZ, created_at TIMESTAMPTZ NOT NULL DEFAULT now());
CREATE INDEX returns_item_idx ON returns(order_item_id);

CREATE SEQUENCE purchase_number_seq START 101;
CREATE TABLE purchase_orders (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), po_number TEXT UNIQUE NOT NULL, supplier_id UUID NOT NULL REFERENCES suppliers(id), status TEXT NOT NULL DEFAULT 'ordered' CHECK (status IN ('ordered','received','cancelled')), expected_on DATE, total_paise INTEGER NOT NULL CHECK (total_paise >= 0), created_at TIMESTAMPTZ NOT NULL DEFAULT now());
CREATE TABLE purchase_order_items (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), purchase_order_id UUID NOT NULL REFERENCES purchase_orders(id), variant_id UUID NOT NULL REFERENCES product_variants(id), quantity INTEGER NOT NULL CHECK (quantity > 0), received INTEGER NOT NULL DEFAULT 0 CHECK (received >= 0 AND received <= quantity), cost_paise INTEGER NOT NULL CHECK (cost_paise >= 0), UNIQUE (purchase_order_id, variant_id));
