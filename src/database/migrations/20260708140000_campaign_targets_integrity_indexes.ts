import { Kysely, sql } from 'kysely';

export async function up(db: Kysely<any>): Promise<void> {
  await sql`
    ALTER TABLE campaign_targets
    ADD CONSTRAINT campaign_targets_target_type_check
    CHECK (target_type IN ('category', 'brand', 'product', 'variant'))
  `.execute(db);

  await db.schema.dropIndex('idx_campaign_targets_campaign').ifExists().execute();
  await db.schema.dropIndex('idx_campaign_targets_tenant').ifExists().execute();

  await db.schema
    .createIndex('idx_campaign_targets_tenant_entity')
    .ifNotExists()
    .on('campaign_targets')
    .columns(['tenant_id', 'target_type', 'target_id'])
    .execute();

  await db.schema
    .createIndex('idx_campaign_targets_tenant_campaign')
    .ifNotExists()
    .on('campaign_targets')
    .columns(['tenant_id', 'campaign_id'])
    .execute();
}

export async function down(db: Kysely<any>): Promise<void> {
  await db.schema.dropIndex('idx_campaign_targets_tenant_campaign').ifExists().execute();
  await db.schema.dropIndex('idx_campaign_targets_tenant_entity').ifExists().execute();

  await db.schema
    .createIndex('idx_campaign_targets_tenant')
    .ifNotExists()
    .on('campaign_targets')
    .column('tenant_id')
    .execute();

  await db.schema
    .createIndex('idx_campaign_targets_campaign')
    .ifNotExists()
    .on('campaign_targets')
    .column('campaign_id')
    .execute();

  await sql`
    ALTER TABLE campaign_targets
    DROP CONSTRAINT IF EXISTS campaign_targets_target_type_check
  `.execute(db);
}
