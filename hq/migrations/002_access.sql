-- Staff access: roles and permissions replace the single users.role column; audit log becomes insert-only.
ALTER TABLE users DROP COLUMN role;
DROP TYPE user_role;
ALTER TABLE users ADD COLUMN auth_id TEXT UNIQUE, ADD COLUMN disabled_at TIMESTAMPTZ;

CREATE TABLE roles (key TEXT PRIMARY KEY, name TEXT NOT NULL);
CREATE TABLE permissions (key TEXT PRIMARY KEY);
CREATE TABLE role_permissions (role_key TEXT NOT NULL REFERENCES roles(key), permission_key TEXT NOT NULL REFERENCES permissions(key), PRIMARY KEY (role_key, permission_key));
CREATE TABLE user_roles (user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE, role_key TEXT NOT NULL REFERENCES roles(key), PRIMARY KEY (user_id, role_key));
CREATE TABLE approvals (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), action TEXT NOT NULL, payload JSONB NOT NULL, requested_by UUID NOT NULL REFERENCES users(id), status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')), decided_by UUID REFERENCES users(id), created_at TIMESTAMPTZ NOT NULL DEFAULT now(), decided_at TIMESTAMPTZ);

INSERT INTO roles (key, name) VALUES
 ('owner','Owner'),('administrator','Administrator'),('product_manager','Product Manager'),('project_manager','Project Manager'),
 ('media_manager','Media Manager'),('inventory_manager','Inventory Manager'),('order_manager','Order Manager'),('finance_manager','Finance Manager'),
 ('marketing_manager','Marketing Manager'),('customer_support','Customer Support'),('developer','Developer'),('viewer','Read-only Viewer');

INSERT INTO permissions (key)
SELECT m || ':' || a FROM unnest(ARRAY['dashboard','products','media','cms','projects','inventory','orders','finance','customers','marketing','integrations','developer','settings','users','audit']) m, unnest(ARRAY['read','write','approve']) a;

-- Owner: everything. Administrator: everything except owner approval.
INSERT INTO role_permissions SELECT 'owner', key FROM permissions;
INSERT INTO role_permissions SELECT 'administrator', key FROM permissions WHERE key NOT LIKE '%:approve';
INSERT INTO role_permissions SELECT key, 'dashboard:read' FROM roles WHERE key NOT IN ('owner','administrator');
-- "module:w" grants read and write, "module:r" grants read.
INSERT INTO role_permissions
SELECT g.role, split_part(g.grant_key, ':', 1) || ':' || a
FROM (VALUES
 ('product_manager','products:w'),('product_manager','media:r'),('product_manager','inventory:r'),('product_manager','cms:r'),
 ('project_manager','projects:w'),('project_manager','media:r'),
 ('media_manager','media:w'),('media_manager','products:r'),
 ('inventory_manager','inventory:w'),('inventory_manager','products:r'),('inventory_manager','orders:r'),
 ('order_manager','orders:w'),('order_manager','inventory:r'),('order_manager','customers:r'),('order_manager','products:r'),
 ('finance_manager','finance:w'),('finance_manager','orders:r'),
 ('marketing_manager','marketing:w'),('marketing_manager','cms:w'),('marketing_manager','media:r'),('marketing_manager','products:r'),
 ('customer_support','customers:w'),('customer_support','orders:r'),('customer_support','products:r'),
 ('developer','developer:w'),('developer','integrations:r'),
 ('viewer','products:r'),('viewer','media:r'),('viewer','cms:r'),('viewer','projects:r'),('viewer','inventory:r'),('viewer','orders:r')
) AS g(role, grant_key)
CROSS JOIN LATERAL unnest(CASE WHEN g.grant_key LIKE '%:w' THEN ARRAY['read','write'] ELSE ARRAY['read'] END) a;

CREATE FUNCTION audit_logs_insert_only() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'audit_logs is insert-only'; END $$;
CREATE TRIGGER audit_logs_no_change BEFORE UPDATE OR DELETE OR TRUNCATE ON audit_logs FOR EACH STATEMENT EXECUTE FUNCTION audit_logs_insert_only();
