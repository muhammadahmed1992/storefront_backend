# Storefront Backend Architecture

## Request lifecycle

1. **TenantContextMiddleware** resolves `tenants.domain_identifier` from `Host` or `X-Tenant-Domain`.
2. Loads enabled feature slugs from `tenant_features` + `platform_features`.
3. Stores context in `AsyncLocalStorage` and `req.tenant`.
4. **JwtAuthGuard** (protected routes) validates cookie JWT and tenant/token alignment.
5. **RolesGuard** / **FeatureGuard** enforce authorization when decorated.
6. Controller → Service → Repository (Kysely) with `tenant_id` filtering.

## Module map

| Module | Responsibility |
|--------|----------------|
| Auth | Register, login, JWT |
| Admin | Tenants, platform features, tenant feature toggles (super_admin) |
| Categories / Brands | Tenant catalog masters |
| Attributes | Dynamic attribute schema + select options |
| Products | *(Phase 2)* CRUD, variants, product_attributes |

## Tenant isolation

- All catalog/commerce rows include `tenant_id`.
- Repositories extending `BaseRepository` read `tenantId` from `AsyncLocalStorage`.
- Never trust client-supplied `tenant_id` in request bodies.

## Feature flags

**Source of truth:** `platform_features` + `tenant_features`.

`tenants.feature_flags` JSON is **deprecated** — not read by guards or middleware.

## RBAC (current)

- `user_roles.name`: `super_admin`, `tenant_admin`, `customer`
- `users.role_id` → single role (normalized permissions in Phase 3)
- `RolesLookupService` caches role IDs at startup
- `is_platform_admin` bypasses tenant scope for platform operators
