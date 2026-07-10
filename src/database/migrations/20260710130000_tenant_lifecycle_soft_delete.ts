import { Kysely } from 'kysely';

/** Add soft-delete support — tenants are archived, never physically removed. */
export async function up(db: Kysely<any>): Promise<void> {
  await db.schema
    .alterTable('tenants')
    .addColumn('deleted_at', 'timestamp')
    .execute();
}

export async function down(db: Kysely<any>): Promise<void> {
  await db.schema.alterTable('tenants').dropColumn('deleted_at').execute();
}
