import { Kysely, sql } from 'kysely';

/** Maps legacy .NET / seed role labels to canonical SaaS names. */
export async function up(db: Kysely<any>): Promise<void> {
  await sql`UPDATE user_roles SET name = 'customer' WHERE lower(name) = 'user'`.execute(db);
  await sql`UPDATE user_roles SET name = 'tenant_admin' WHERE lower(name) = 'admin'`.execute(db);

  await sql`
    INSERT INTO user_roles (name) VALUES ('customer')
    ON CONFLICT (name) DO NOTHING
  `.execute(db);

  await sql`
    INSERT INTO user_roles (name) VALUES ('tenant_admin')
    ON CONFLICT (name) DO NOTHING
  `.execute(db);

  await sql`
    UPDATE users u
    SET role_id = (SELECT id FROM user_roles WHERE name = 'super_admin' LIMIT 1)
    WHERE u.is_platform_admin = true
  `.execute(db);

  console.log('✓ Legacy role names normalized');
}

export async function down(): Promise<void> {
  // Data migration — no safe automatic rollback
}
