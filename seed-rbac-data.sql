-- =========================================================================
-- SEED RBAC: Super Admin + tenant feature links
-- Run after migrations and seed-initial-data.sql
-- =========================================================================

INSERT INTO users (
  tenant_id,
  email,
  password_hash,
  first_name,
  last_name,
  role_id,
  is_platform_admin,
  is_active
)
SELECT
  NULL,
  'admin@storefront.com',
  '$2b$10$5VbYjrhBIMODXQbk9bMSzet4TdDu5Om1Cnw4I7mBy.KOtugvmFNb6',
  'Platform',
  'Administrator',
  (SELECT id FROM user_roles WHERE name = 'super_admin' LIMIT 1),
  true,
  true
WHERE NOT EXISTS (
  SELECT 1 FROM users WHERE email = 'admin@storefront.com' AND is_platform_admin = true
);

INSERT INTO tenant_features (tenant_id, feature_id, is_enabled, enabled_at)
SELECT
  t.id,
  f.id,
  true,
  CURRENT_TIMESTAMP
FROM tenants t
CROSS JOIN platform_features f
ON CONFLICT (tenant_id, feature_id) DO NOTHING;

SELECT 'Super Admin:' AS status;
SELECT id, email, role_id, is_platform_admin FROM users WHERE is_platform_admin = true;
