import 'dotenv/config';
import { execSync } from 'child_process';
import { existsSync } from 'fs';
import { resolve } from 'path';

const sqlFile = process.argv[2];
if (!sqlFile) {
  console.error('Usage: ts-node scripts/run-psql.ts <sql-file>');
  process.exit(1);
}

const filePath = resolve(process.cwd(), sqlFile);
if (!existsSync(filePath)) {
  console.error(`SQL file not found: ${filePath}`);
  process.exit(1);
}

const required = ['DB_HOST', 'DB_PORT', 'DB_NAME', 'DB_USER', 'DB_PASSWORD'] as const;
for (const key of required) {
  if (!process.env[key]) {
    console.error(`Missing required environment variable: ${key}`);
    process.exit(1);
  }
}

const env = {
  ...process.env,
  PGHOST: process.env.DB_HOST,
  PGPORT: String(process.env.DB_PORT),
  PGDATABASE: process.env.DB_NAME,
  PGUSER: process.env.DB_USER,
  PGPASSWORD: process.env.DB_PASSWORD,
};

execSync(`psql -f "${filePath}"`, {
  stdio: 'inherit',
  env,
});
