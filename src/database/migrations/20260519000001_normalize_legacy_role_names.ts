import { Kysely, sql } from 'kysely';

/**
 * =========================================================
 * ROLE NORMALIZATION (LEGACY → CANONICAL)
 * =========================================================
 */

export async function up(db: Kysely<any>): Promise<void> {
  const trx = db;
    // ---------------------------------------------------------
    // 1. Normalize legacy role names
    // ---------------------------------------------------------

    await sql`
      UPDATE user_roles
      SET name = 'customer'
      WHERE lower(name) = 'user'
    `.execute(trx);

    await sql`
      UPDATE user_roles
      SET name = 'tenant_admin'
      WHERE lower(name) = 'admin'
    `.execute(trx);

    // ---------------------------------------------------------
    // 2. Ensure canonical roles exist (idempotent)
    // ---------------------------------------------------------

    await sql`
      INSERT INTO user_roles (name)
      SELECT 'customer'
      WHERE NOT EXISTS (
        SELECT 1 FROM user_roles WHERE name = 'customer'
      )
    `.execute(trx);

    await sql`
      INSERT INTO user_roles (name)
      SELECT 'tenant_admin'
      WHERE NOT EXISTS (
        SELECT 1 FROM user_roles WHERE name = 'tenant_admin'
      )
    `.execute(trx);

    await sql`
      INSERT INTO user_roles (name)
      SELECT 'super_admin'
      WHERE NOT EXISTS (
        SELECT 1 FROM user_roles WHERE name = 'super_admin'
      )
    `.execute(trx);

    // ---------------------------------------------------------
    // 3. Resolve role IDs once (avoid subquery repetition)
    // ---------------------------------------------------------

    const roles = await trx
      .selectFrom('user_roles')
      .select(['id', 'name'])
      .execute();

    const roleMap = Object.fromEntries(
      roles.map((r) => [r.name, r.id])
    );

    const superAdminId = roleMap['super_admin'];
    const tenantAdminId = roleMap['tenant_admin'];
    const customerId = roleMap['customer'];

    // ---------------------------------------------------------
    // 4. Assign roles safely
    // ---------------------------------------------------------

    if (superAdminId) {
      await sql`
        UPDATE users
        SET role_id = ${superAdminId}
        WHERE is_platform_admin = true
      `.execute(trx);
    }

    if (tenantAdminId && customerId) {
      await sql`
        UPDATE users
        SET role_id = ${tenantAdminId}
        WHERE is_platform_admin = false
          AND role_id IS NOT NULL
      `.execute(trx);
    }

    console.log('✓ Legacy role names normalized safely');
}

/**
 * =========================================================
 * DOWN (INTENTIONALLY NO-OP)
 * =========================================================
 */

export async function down(): Promise<void> {
  // Data migration — irreversible safely
}