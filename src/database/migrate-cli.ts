import * as path from 'path';
import { Pool } from 'pg';
import { promises as fs } from 'fs';
import { Kysely, Migrator, PostgresDialect, FileMigrationProvider } from 'kysely';

async function runMigration() {
  // Explicit pool for deployment execution scripts
  const db = new Kysely<any>({
    dialect: new PostgresDialect({
      pool: new Pool({
        connectionString:
          process.env.DATABASE_URL ||
          'postgres://tempux_user:abc@123@localhost:5432/pharmaceris_db',
        max: 1, // Single connection is safer for system structural mutations
      }),
    }),
  });

  const migrator = new Migrator({
    db,
    provider: new FileMigrationProvider({
      fs,
      path,
      // Target the exact directory housing your migration files
      migrationFolder: path.join(__dirname, 'migrations'),
    }),
  });

  console.log('Inspecting migration matrix logs...');
  const { error, results } = await migrator.migrateToLatest();

  results?.forEach((it) => {
    if (it.status === 'Success') {
      console.log(`Migration "${it.migrationName}" executed successfully.`);
    } else if (it.status === 'Error') {
      console.error(`Migration "${it.migrationName}" crashed mid-execution.`);
    }
  });

  if (error) {
    console.error('Critical Database Migration Failure:', error);
    await db.destroy();
    process.exit(1);
  }

  console.log('🎉 Database structural sync complete.');
  await db.destroy();
  process.exit(0);
}

runMigration();
