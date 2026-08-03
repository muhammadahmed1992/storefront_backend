import { Kysely } from 'kysely';

/**
 * Auth token tables and email verification column for transactional mail flows.
 */
export async function up(db: Kysely<any>): Promise<void> {
  await db.schema
    .alterTable('users')
    .addColumn('email_verified_at', 'timestamptz')
    .execute();

  await db.schema
    .createTable('email_verification_tokens')
    .addColumn('id', 'serial', (col) => col.primaryKey())
    .addColumn('tenant_id', 'integer', (col) => col.notNull())
    .addColumn('user_id', 'integer', (col) => col.notNull())
    .addColumn('code_hash', 'varchar(128)', (col) => col.notNull())
    .addColumn('expires_at', 'timestamptz', (col) => col.notNull())
    .addColumn('attempt_count', 'integer', (col) => col.notNull().defaultTo(0))
    .addColumn('resend_count', 'integer', (col) => col.notNull().defaultTo(0))
    .addColumn('last_sent_at', 'timestamptz')
    .addColumn('created_at', 'timestamptz', (col) => col.defaultTo(db.fn('now')))
    .execute();

  await db.schema
    .createIndex('idx_email_verification_tokens_user')
    .on('email_verification_tokens')
    .columns(['tenant_id', 'user_id'])
    .execute();

  await db.schema
    .createTable('password_reset_tokens')
    .addColumn('id', 'serial', (col) => col.primaryKey())
    .addColumn('tenant_id', 'integer', (col) => col.notNull())
    .addColumn('user_id', 'integer', (col) => col.notNull())
    .addColumn('token_hash', 'varchar(128)', (col) => col.notNull())
    .addColumn('expires_at', 'timestamptz', (col) => col.notNull())
    .addColumn('used_at', 'timestamptz')
    .addColumn('created_at', 'timestamptz', (col) => col.defaultTo(db.fn('now')))
    .execute();

  await db.schema
    .createIndex('idx_password_reset_tokens_user')
    .on('password_reset_tokens')
    .columns(['tenant_id', 'user_id'])
    .execute();
}

export async function down(db: Kysely<any>): Promise<void> {
  await db.schema.dropIndex('idx_password_reset_tokens_user').execute();
  await db.schema.dropTable('password_reset_tokens').execute();
  await db.schema.dropIndex('idx_email_verification_tokens_user').execute();
  await db.schema.dropTable('email_verification_tokens').execute();
  await db.schema
    .alterTable('users')
    .dropColumn('email_verified_at')
    .execute();
}
