import { Client, Pool } from 'pg';
import { Migrator, Kysely, PostgresDialect, FileMigrationProvider } from 'kysely';
import * as path from 'path';
import { promises as fs } from 'fs';

/**
 * Connects to the default system database ('postgres') to verify 
 * if our target database shell exists. If not, it creates it.
 */
async function ensureDatabaseExists() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    console.error("❌ Error: DATABASE_URL environment variable is missing.");
    process.exit(1);
  }

  try {
    const url = new URL(connectionString);
    const targetDb = url.pathname.substring(1); // Extracts 'pharmaceris_db'
    
    // Redirect connection string pointing to the management database
    url.pathname = '/postgres';
    const managementConnectionString = url.toString();

    const client = new Client({ connectionString: managementConnectionString });
    
    await client.connect();
    
    // Query the Postgres catalog tables to see if the database exists
    const res = await client.query(
      `SELECT 1 FROM pg_database WHERE datname = $1`, 
      [targetDb]
    );

    if (res.rowCount === 0) {
      console.log(`🚀 Database "${targetDb}" not found in catalog. Creating it...`);
      // Database names containing special characters or starting with numbers 
      // are safely wrapped in double quotes
      await client.query(`CREATE DATABASE "${targetDb}"`);
      console.log(`✅ Database "${targetDb}" safely created.`);
    } else {
      console.log(`ℹ️ Database "${targetDb}" already exists. Proceeding...`);
    }
    
    await client.end();
  } catch (error) {
    console.error("❌ Fatal error verifying/creating database shell:");
    console.error(error);
    process.exit(1);
  }
}

/**
 * Initializes Kysely, scans the migrations folder, and executes pending updates.
 */
async function runMigrations() {
  // 1. Double check database presence before attempting Kysely initialization
  await ensureDatabaseExists();

  console.log('📦 Initializing connection pool for Kysely...');
  
  // 2. Safely configure PostgresDialect with a standard connection Pool
  const db = new Kysely<any>({
    dialect: new PostgresDialect({
      pool: new Pool({
        connectionString: process.env.DATABASE_URL,
      }),
    }),
  });

  // 3. Setup migration discovery properties
  const migrator = new Migrator({
    db,
    provider: new FileMigrationProvider({
      fs,
      path,
      // Adjust this path if your migration scripts live elsewhere
      migrationFolder: path.join(__dirname, 'migrations'), 
    }),
  });

  console.log('🚀 Running Kysely schema migrations...');
  const { error, results } = await migrator.migrateToLatest();

  // 4. Log step execution outcomes
  results?.forEach((it) => {
    if (it.status === 'Success') {
      console.log(`✨ Migration "${it.migrationName}" executed successfully`);
    } else if (it.status === 'Error') {
      console.error(`❌ Migration "${it.migrationName}" failed mid-execution`);
    }
  });

  // 5. Handle systemic errors or close connections cleanly
  if (error) {
    console.error('❌ Failed to complete complete schema migration sequence:');
    console.error(error);
    await db.destroy();
    process.exit(1);
  }

  await db.destroy();
  console.log('🎉 Database setup completely synchronized!');
}

// Execute the automation sequence
runMigrations();