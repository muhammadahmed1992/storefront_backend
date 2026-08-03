import { Kysely, sql } from 'kysely';

/**
 * Fix user email uniqueness for multi-tenant registration.
 *
 * Legacy schema kept users_email_key (email globally unique).
 * Multi-tenant apps require email unique per tenant, not globally.
 */
export async function up(db: Kysely<any>): Promise<void> {
  await sql`ALTER TABLE users DROP CONSTRAINT IF EXISTS users_email_key`.execute(db);

  await sql`
    CREATE UNIQUE INDEX IF NOT EXISTS users_tenant_email_key
    ON users (tenant_id, email)
    WHERE tenant_id IS NOT NULL AND is_platform_admin = false
  `.execute(db);
}

export async function down(db: Kysely<any>): Promise<void> {
  await sql`DROP INDEX IF EXISTS users_tenant_email_key`.execute(db);

  await sql`
    CREATE UNIQUE INDEX IF NOT EXISTS users_email_key
    ON users (email)
  `.execute(db);
}
