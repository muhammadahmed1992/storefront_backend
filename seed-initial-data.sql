-- =========================================================================
-- SEED INITIAL DATA FOR DEVELOPMENT
-- =========================================================================

-- 1. Insert User Roles
INSERT INTO user_roles (id, name) VALUES 
  (1, 'customer'),
  (2, 'admin'),
  (3, 'manager')
ON CONFLICT (name) DO NOTHING;

-- 2. Insert OAuth Providers
INSERT INTO oauth_providers (id, name) VALUES 
  (1, 'google'),
  (2, 'facebook'),
  (3, 'github')
ON CONFLICT (name) DO NOTHING;

-- 3. Insert Order Status
INSERT INTO order_status (id, status) VALUES 
  (1, 'pending'),
  (2, 'processing'),
  (3, 'shipped'),
  (4, 'delivered'),
  (5, 'cancelled'),
  (6, 'refunded')
ON CONFLICT DO NOTHING;

-- 4. Insert Currency
INSERT INTO currency (id, code) VALUES 
  (1, 'PKR'),
  (2, 'USD'),
  (3, 'EUR')
ON CONFLICT DO NOTHING;

-- 5. Insert Test Tenants (already done, but included for completeness)
INSERT INTO tenants (name, domain_identifier, storage_key, is_active)
VALUES 
  ('Test Store', 'localhost', 'test-store', true),
  ('Demo Store', 'demo.localhost', 'demo-store', true)
ON CONFLICT (domain_identifier) DO NOTHING;

-- Reset sequences to ensure proper ID generation
SELECT setval('user_roles_id_seq', (SELECT MAX(id) FROM user_roles));
SELECT setval('oauth_providers_id_seq', (SELECT MAX(id) FROM oauth_providers));
SELECT setval('order_status_id_seq', (SELECT MAX(id) FROM order_status));
SELECT setval('currency_id_seq', (SELECT MAX(id) FROM currency));

-- Verify data
SELECT 'Tenants:' as table_name;
SELECT id, name, domain_identifier, is_active FROM tenants;

SELECT 'User Roles:' as table_name;
SELECT * FROM user_roles;

SELECT 'Order Status:' as table_name;
SELECT * FROM order_status;
