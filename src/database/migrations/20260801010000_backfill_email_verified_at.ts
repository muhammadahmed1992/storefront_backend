import { Kysely, sql } from 'kysely';

/** Grandfather existing accounts as verified when OTP flow is introduced. */
export async function up(db: Kysely<any>): Promise<void> {
  await sql`
    UPDATE users
    SET email_verified_at = COALESCE(email_verified_at, created_at, NOW())
    WHERE email_verified_at IS NULL
  `.execute(db);
}

export async function down(_db: Kysely<any>): Promise<void> {
  // Non-reversible safely — no-op
}
