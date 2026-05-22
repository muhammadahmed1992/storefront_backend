import { Kysely, sql } from 'kysely';

export async function columnExists(
  db: Kysely<any>,
  table: string,
  column: string
): Promise<boolean> {
  const result = await sql<{ exists: boolean }>`
    SELECT EXISTS (
      SELECT 1
      FROM information_schema.columns
      WHERE table_schema = 'public'
        AND table_name = ${table}
        AND column_name = ${column}
    ) AS exists
  `.execute(db);

  return !!result.rows[0]?.exists;
}

export async function tableExists(
  db: Kysely<any>,
  table: string
): Promise<boolean> {
  const result = await sql<{ exists: boolean }>`
    SELECT EXISTS (
      SELECT 1
      FROM information_schema.tables
      WHERE table_schema = 'public'
        AND table_name = ${table}
    ) AS exists
  `.execute(db);

  return !!result.rows[0]?.exists;
}

export async function indexExists(
  db: Kysely<any>,
  name: string
): Promise<boolean> {
  const result = await db
    .selectFrom('pg_indexes')
    .select('indexname')
    .where('indexname', '=', name)
    .executeTakeFirst();

  return !!result;
}

export async function columnsExist(
  db: Kysely<any>,
  table: string,
  columns: string[]
): Promise<boolean> {
  if (columns.length === 0) {
    return false;
  }

  const result = await sql<{ count: string }>`
    SELECT COUNT(*)::text AS count
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = ${table}
      AND column_name IN (${sql.join(
        columns.map((column) => sql`${column}`),
        sql`, `
      )})
  `.execute(db);

  return Number(result.rows[0]?.count ?? 0) === columns.length;
}

export async function safeCreateIndex(
  db: Kysely<any>,
  name: string,
  table: string,
  columns: string[]
): Promise<void> {
  if (await indexExists(db, name)) {
    return;
  }

  if (!(await tableExists(db, table))) {
    return;
  }

  if (!(await columnsExist(db, table, columns))) {
    return;
  }

  await db.schema.createIndex(name).on(table).columns(columns).execute();
}
