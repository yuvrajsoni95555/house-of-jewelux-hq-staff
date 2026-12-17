-- RIVANE PostgreSQL foundation. Monetary amounts are stored in paise (integer).
CREATE EXTENSION IF NOT EXISTS citext;
CREATE TYPE order_status AS ENUM ('pending_payment','payment_failed','confirmed','processing','packed','shipped','out_for_delivery','delivered','cancelled','return_requested','return_approved','returned','refund_pending','refunded','return_to_origin');
CREATE TYPE payment_status AS ENUM ('pending','authorized','paid','failed','refunded');
CREATE TYPE user_role AS ENUM ('owner','administrator','product_manager','order_manager','support_staff','customer');

CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(), email CITEXT UNIQUE NOT NULL, role user_role NOT NULL DEFAULT 'customer', created_at TIMESTAMPTZ NOT NULL DEFAULT now(), updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE customer_profiles (user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, first_name TEXT, last_name TEXT, phone TEXT, marketing_consent BOOLEAN NOT NULL DEFAULT false);
CREATE TABLE addresses (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE, full_name TEXT NOT NULL, phone TEXT NOT NULL, line_1 TEXT NOT NULL, line_2 TEXT, landmark TEXT, city TEXT NOT NULL, state TEXT NOT NULL, pin_code VARCHAR(6) NOT NULL, country_code CHAR(2) NOT NULL DEFAULT 'IN', is_default BOOLEAN NOT NULL DEFAULT false);

CREATE TABLE categories (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), slug TEXT UNIQUE NOT NULL, name TEXT NOT NULL, parent_id UUID REFERENCES categories(id), is_active BOOLEAN NOT NULL DEFAULT false, sort_order INTEGER NOT NULL DEFAULT 0);
CREATE TABLE collections (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), slug TEXT UNIQUE NOT NULL, name TEXT NOT NULL, description TEXT, is_active BOOLEAN NOT NULL DEFAULT false, starts_at TIMESTAMPTZ, ends_at TIMESTAMPTZ);
CREATE TABLE products (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), slug TEXT UNIQUE NOT NULL, name TEXT NOT NULL, description TEXT, category_id UUID REFERENCES categories(id), status TEXT NOT NULL CHECK(status IN ('draft','active','archived')), seo_title TEXT, seo_description TEXT, created_at TIMESTAMPTZ NOT NULL DEFAULT now(), updated_at TIMESTAMPTZ NOT NULL DEFAULT now());
CREATE TABLE product_variants (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE, sku TEXT UNIQUE NOT NULL, color_name TEXT, size_name TEXT, price_paise INTEGER NOT NULL CHECK(price_paise >= 0), compare_at_price_paise INTEGER CHECK(compare_at_price_paise IS NULL OR compare_at_price_paise >= price_paise), is_active BOOLEAN NOT NULL DEFAULT true, UNIQUE(product_id,color_name,size_name));
CREATE TABLE product_media (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE, kind TEXT NOT NULL CHECK(kind IN ('image','video','model_3d')), storage_key TEXT NOT NULL, alt_text TEXT, sort_order INTEGER NOT NULL DEFAULT 0, UNIQUE(product_id,storage_key));
CREATE TABLE collection_products (collection_id UUID REFERENCES collections(id) ON DELETE CASCADE, product_id UUID REFERENCES products(id) ON DELETE CASCADE, sort_order INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(collection_id,product_id));
CREATE TABLE inventory (variant_id UUID PRIMARY KEY REFERENCES product_variants(id) ON DELETE CASCADE, on_hand INTEGER NOT NULL DEFAULT 0 CHECK(on_hand >= 0), reserved INTEGER NOT NULL DEFAULT 0 CHECK(reserved >= 0), CHECK(reserved <= on_hand));
CREATE TABLE stock_movements (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), variant_id UUID NOT NULL REFERENCES product_variants(id), change_quantity INTEGER NOT NULL, reason TEXT NOT NULL, actor_id UUID REFERENCES users(id), created_at TIMESTAMPTZ NOT NULL DEFAULT now());

CREATE TABLE carts (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), user_id UUID REFERENCES users(id) ON DELETE CASCADE, guest_token_hash TEXT UNIQUE, currency CHAR(3) NOT NULL DEFAULT 'INR', updated_at TIMESTAMPTZ NOT NULL DEFAULT now(), CHECK(user_id IS NOT NULL OR guest_token_hash IS NOT NULL));
CREATE TABLE cart_items (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), cart_id UUID NOT NULL REFERENCES carts(id) ON DELETE CASCADE, variant_id UUID NOT NULL REFERENCES product_variants(id), quantity INTEGER NOT NULL CHECK(quantity > 0), UNIQUE(cart_id,variant_id));
CREATE TABLE wishlists (user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE, product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE, created_at TIMESTAMPTZ NOT NULL DEFAULT now(), PRIMARY KEY(user_id,product_id));

CREATE TABLE coupons (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), code TEXT UNIQUE NOT NULL, kind TEXT NOT NULL CHECK(kind IN ('percent','fixed')), amount INTEGER NOT NULL CHECK(amount > 0), minimum_order_paise INTEGER, starts_at TIMESTAMPTZ, ends_at TIMESTAMPTZ, maximum_redemptions INTEGER, active BOOLEAN NOT NULL DEFAULT true);
CREATE TABLE orders (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), order_number TEXT UNIQUE NOT NULL, user_id UUID REFERENCES users(id), email CITEXT NOT NULL, status order_status NOT NULL DEFAULT 'pending_payment', currency CHAR(3) NOT NULL DEFAULT 'INR', subtotal_paise INTEGER NOT NULL CHECK(subtotal_paise >= 0), discount_paise INTEGER NOT NULL DEFAULT 0 CHECK(discount_paise >= 0), tax_paise INTEGER NOT NULL DEFAULT 0 CHECK(tax_paise >= 0), shipping_paise INTEGER NOT NULL DEFAULT 0 CHECK(shipping_paise >= 0), total_paise INTEGER NOT NULL CHECK(total_paise >= 0), shipping_address JSONB NOT NULL, billing_address JSONB, created_at TIMESTAMPTZ NOT NULL DEFAULT now());
CREATE TABLE order_items (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), order_id UUID NOT NULL REFERENCES orders(id) ON DELETE RESTRICT, variant_id UUID REFERENCES product_variants(id), sku TEXT NOT NULL, product_name TEXT NOT NULL, variant_name TEXT, unit_price_paise INTEGER NOT NULL, quantity INTEGER NOT NULL CHECK(quantity > 0), line_total_paise INTEGER NOT NULL);
CREATE TABLE order_status_history (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE, status order_status NOT NULL, note TEXT, actor_id UUID REFERENCES users(id), created_at TIMESTAMPTZ NOT NULL DEFAULT now());
CREATE TABLE payments (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), order_id UUID NOT NULL REFERENCES orders(id), provider TEXT NOT NULL, provider_payment_id TEXT UNIQUE, provider_order_id TEXT UNIQUE, status payment_status NOT NULL DEFAULT 'pending', amount_paise INTEGER NOT NULL, raw_event JSONB, created_at TIMESTAMPTZ NOT NULL DEFAULT now());
CREATE TABLE shipments (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), order_id UUID NOT NULL REFERENCES orders(id), provider TEXT NOT NULL, tracking_number TEXT UNIQUE, status TEXT NOT NULL, raw_tracking JSONB, created_at TIMESTAMPTZ NOT NULL DEFAULT now());
CREATE TABLE audit_logs (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), actor_id UUID REFERENCES users(id), action TEXT NOT NULL, entity_type TEXT NOT NULL, entity_id UUID, metadata JSONB, created_at TIMESTAMPTZ NOT NULL DEFAULT now());

CREATE INDEX product_search_idx ON products USING GIN (to_tsvector('simple', coalesce(name,'') || ' ' || coalesce(description,'')));
CREATE INDEX variants_product_idx ON product_variants(product_id) WHERE is_active;
CREATE INDEX order_user_created_idx ON orders(user_id, created_at DESC);
CREATE INDEX orders_status_idx ON orders(status, created_at DESC);
CREATE INDEX shipment_order_idx ON shipments(order_id);
