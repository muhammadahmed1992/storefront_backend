# Storefront Platform Engineering Rulebook (v1)

This should become your team's standard.

---

# 1. Data lifecycle

Every entity belongs to one of three lifecycle types.

### Type A — Business Data (Soft Delete + Restore)

Never physically deleted.

Examples:

* Tenants
* Categories
* Brands
* Products
* Campaigns
* Promotions / Coupon Codes
* Attributes
* Ingredients

Rules

* `deleted_at TIMESTAMP NULL`
* `DELETE` = archive
* `POST /restore`
* hidden from normal queries
* visible through archived filter
* partial unique indexes

---

### Type B — Child / Generated Data

Never restored individually.

Examples

* product_images
* campaign_targets
* category_brands
* product_attributes
* variant attribute values

Rules

* hard delete
* recreated automatically
* no restore

---

### Type C — Historical Records

Never deleted.

Examples

* orders
* order_items
* audit logs
* payment history

Rules

* immutable
* no delete endpoint
* no restore endpoint

---

# 2. Every soft-delete module must expose the same API

```
GET /resource
GET /resource?status=archived
GET /resource?status=all

DELETE /resource/:id

POST /resource/:id/restore
```

Never invent different APIs.

---

# 3. Repository Rules

Every repository must inherit the same behavior.

```
Active()
Archived()
All()

notDeleted()

archive()

restore()
```

Never manually write

```
where deleted_at is null
```

throughout the codebase.

---

# 4. Duplicate policy

Archived records NEVER block creation.

DB:

Partial Unique Index

```
UNIQUE (...)
WHERE deleted_at IS NULL
```

Never implement duplicate logic in services.

Database remains source of truth.

---

# 5. Lifecycle states

Business entities should expose a status.

Examples

Tenant

```
active
suspended
deleted
```

Catalog

```
active
inactive
deleted
```

Campaign

```
draft
scheduled
active
expired
deleted
```

Promotion

```
scheduled
active
expired
deleted
```

Never derive this inside the frontend.

Backend computes it.

---

# 6. Controllers

Controllers never know soft-delete implementation.

They only call

```
service.archive()

service.restore()

service.list(status)
```

---

# 7. Services

Services own business rules only.

Repositories own SQL.

Never mix.

---

# 8. Frontend

Every admin module should eventually have

```
All
Active
Inactive
Archived
```

filters where applicable.

Restore button

Archive button

Status badge

No permanent delete button.

---

# 9. Database

Business tables

```
deleted_at

created_at

updated_at
```

All of them.

No exceptions.

---

# 10. Future Purge

Years later

```
Archived
↓

Retention policy

↓

Background purge
```

Never delete immediately.