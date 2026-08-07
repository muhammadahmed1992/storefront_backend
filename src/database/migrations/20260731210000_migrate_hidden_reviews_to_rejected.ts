import { Kysely, sql } from 'kysely';

/** Collapse legacy hidden status into rejected (same storefront behavior). */
export async function up(db: Kysely<any>): Promise<void> {
  await sql`
    UPDATE product_reviews
    SET status = 'rejected', is_approved = false, updated_at = CURRENT_TIMESTAMP
    WHERE status = 'hidden'
  `.execute(db);
}

export async function down(_db: Kysely<any>): Promise<void> {
  /* irreversible — hidden and rejected are equivalent in product behavior */
}
