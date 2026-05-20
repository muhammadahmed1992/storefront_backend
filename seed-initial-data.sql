-- =========================================================================
-- SEED INITIAL DATA FOR DEVELOPMENT
-- =========================================================================

-- 1. Canonical user roles (by name — safe on existing databases)
INSERT INTO user_roles (name) VALUES
  ('super_admin'),
  ('tenant_admin'),
  ('customer')
ON CONFLICT (name) DO NOTHING;

-- 2. OAuth providers
INSERT INTO oauth_providers (id, name) VALUES
  (1, 'google'),
  (2, 'facebook'),
  (3, 'github')
ON CONFLICT (name) DO NOTHING;

-- 3. Order status
INSERT INTO order_status (id, status) VALUES
  (1, 'pending'),
  (2, 'processing'),
  (3, 'shipped'),
  (4, 'delivered'),
  (5, 'cancelled'),
  (6, 'refunded')
ON CONFLICT DO NOTHING;

-- 4. Currency
INSERT INTO currency (id, code) VALUES
  (1, 'PKR'),
  (2, 'USD'),
  (3, 'EUR')
ON CONFLICT DO NOTHING;

-- 5. Test tenants
INSERT INTO tenants (name, domain_identifier, storage_key, is_active)
VALUES
  ('Test Store', 'localhost', 'test-store', true),
  ('Demo Store', 'demo.localhost', 'demo-store', true)
ON CONFLICT (domain_identifier) DO NOTHING;

SELECT setval('user_roles_id_seq', (SELECT MAX(id) FROM user_roles));
SELECT setval('oauth_providers_id_seq', (SELECT MAX(id) FROM oauth_providers));
SELECT setval('order_status_id_seq', (SELECT MAX(id) FROM order_status));
SELECT setval('currency_id_seq', (SELECT MAX(id) FROM currency));

SELECT 'User Roles:' AS table_name;
SELECT * FROM user_roles ORDER BY id;
