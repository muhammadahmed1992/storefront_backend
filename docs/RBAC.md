# RBAC

## Current model (Phase 0)

```
users.role_id → user_roles.id
user_roles.name ∈ { super_admin, tenant_admin, customer }
users.is_platform_admin → platform operator (cross-tenant)
```

## Guards

- `@Roles('tenant_admin')` + `RolesGuard` — resolves role name via `RolesLookupService`, not hardcoded IDs.
- Platform admins are treated as `super_admin` for `@Roles('super_admin')` routes.

## Seeds

`seed-initial-data.sql` inserts canonical roles with stable IDs on fresh databases.

`seed-rbac-data.sql` creates the platform super admin using `role_id` from `user_roles WHERE name = 'super_admin'`.

## Phase 3 (planned)

Tables: `permissions`, `roles`, `role_permissions`, `user_roles` (many-to-many).

Replace single `users.role_id` without breaking existing JWT flows.
