-- Dev tenant admin for storefront at domain_identifier = 'localhost'
-- Login: admin@localhost / Admin123!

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
  t.id,
  'admin@localhost',
  '$2b$10$fD1WJmlpLgqxpF9lhRIgAOFMlvU/jZSC3bO0UaAYO09sHsAEY7wWC',
  'Store',
  'Admin',
  (SELECT id FROM user_roles WHERE name = 'tenant_admin' LIMIT 1),
  false,
  true
FROM tenants t
WHERE t.domain_identifier = 'localhost'
  AND NOT EXISTS (
    SELECT 1 FROM users u
    WHERE u.email = 'admin@localhost' AND u.tenant_id = t.id
  );
