ALTER TABLE products
  ADD COLUMN department TEXT NOT NULL DEFAULT 'jewellery' CHECK (department IN ('jewellery','clothing')),
  ADD COLUMN make_type TEXT NOT NULL DEFAULT 'ready' CHECK (make_type IN ('ready','custom')),
  ADD COLUMN care TEXT, ADD COLUMN warranty TEXT, ADD COLUMN certification TEXT, ADD COLUMN hallmark TEXT;
ALTER TABLE product_variants
  ADD COLUMN cost_paise INTEGER CHECK (cost_paise >= 0),
  ADD COLUMN metal TEXT, ADD COLUMN purity TEXT, ADD COLUMN gemstone TEXT, ADD COLUMN weight TEXT, ADD COLUMN dimensions TEXT, ADD COLUMN finish TEXT;

CREATE TABLE customers (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), name TEXT NOT NULL, email CITEXT, phone TEXT, city TEXT, vip BOOLEAN NOT NULL DEFAULT false, marketing_consent BOOLEAN NOT NULL DEFAULT false, notes TEXT, created_at TIMESTAMPTZ NOT NULL DEFAULT now());
CREATE TABLE enquiries (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), customer_id UUID NOT NULL REFERENCES customers(id), title TEXT NOT NULL, metal TEXT, gemstone TEXT, quote_paise INTEGER CHECK (quote_paise >= 0), due_date DATE, stage TEXT NOT NULL DEFAULT 'new' CHECK (stage IN ('new','quoted','design','approved','production','quality_check','dispatched','delivered','closed')), notes TEXT, created_at TIMESTAMPTZ NOT NULL DEFAULT now());
CREATE TABLE suppliers (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), name TEXT NOT NULL, email CITEXT, phone TEXT, notes TEXT, created_at TIMESTAMPTZ NOT NULL DEFAULT now());
CREATE TABLE projects (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), name TEXT NOT NULL, kind TEXT NOT NULL DEFAULT 'design' CHECK (kind IN ('design','photography','website','marketing','other')), status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('planned','active','on_hold','done')), deadline DATE, budget_paise INTEGER CHECK (budget_paise >= 0), created_at TIMESTAMPTZ NOT NULL DEFAULT now());
CREATE TABLE tasks (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), project_id UUID NOT NULL REFERENCES projects(id), title TEXT NOT NULL, assignee TEXT, priority TEXT NOT NULL DEFAULT 'normal' CHECK (priority IN ('low','normal','high')), status TEXT NOT NULL DEFAULT 'todo' CHECK (status IN ('todo','doing','review','done')), due_date DATE, notes TEXT, created_at TIMESTAMPTZ NOT NULL DEFAULT now());
CREATE TABLE expenses (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), spent_on DATE NOT NULL, category TEXT NOT NULL, description TEXT, amount_paise INTEGER NOT NULL CHECK (amount_paise > 0), supplier_id UUID REFERENCES suppliers(id), created_at TIMESTAMPTZ NOT NULL DEFAULT now());

ALTER TABLE orders ALTER COLUMN email DROP NOT NULL, ALTER COLUMN shipping_address DROP NOT NULL,
  ADD COLUMN customer_id UUID REFERENCES customers(id),
  ADD COLUMN channel TEXT NOT NULL DEFAULT 'manual' CHECK (channel IN ('website','whatsapp','manual'));
CREATE SEQUENCE order_number_seq START 1001;
