-- =========================================================================
-- SEED RBAC DATA: Super Admin & Tenant Features
-- =========================================================================

-- 1. Create Super Admin User (platform-level, no tenant)
-- Password: SuperAdmin@123 (hashed with bcrypt, 10 rounds)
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
VALUES (
  NULL,  -- No tenant for super admin
  'admin@platform.com',
  '$2b$10$5VbYjrhBIMODXQbk9bMSzet4TdDu5Om1Cnw4I7mBy.KOtugvmFNb6',  -- SuperAdmin@123
  'Platform',
  'Administrator',
  1,  -- super_admin role
  true,
  true
)
ON CONFLICT (email) DO NOTHING;

-- 2. Enable all platform features for existing tenants
-- This gives all current tenants access to all features by default
INSERT INTO tenant_features (tenant_id, feature_id, is_enabled, enabled_at)
SELECT 
  t.id as tenant_id,
  f.id as feature_id,
  true as is_enabled,
  CURRENT_TIMESTAMP as enabled_at
FROM tenants t
CROSS JOIN platform_features f
ON CONFLICT (tenant_id, feature_id) DO NOTHING;

-- 3. Verify data
SELECT 'Super Admin Created:' as status;
SELECT id, email, first_name, last_name, is_platform_admin, tenant_id 
FROM users 
WHERE is_platform_admin = true;

SELECT 'Platform Features:' as status;
SELECT id, name, slug, is_active FROM platform_features ORDER BY id;

SELECT 'Tenant Features Enabled:' as status;
SELECT 
  t.name as tenant_name,
  COUNT(tf.id) as enabled_features
FROM tenants t
LEFT JOIN tenant_features tf ON t.id = tf.tenant_id AND tf.is_enabled = true
GROUP BY t.id, t.name
ORDER BY t.name;
