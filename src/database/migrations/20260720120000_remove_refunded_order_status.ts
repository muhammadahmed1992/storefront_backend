import { Kysely, sql } from 'kysely';

/** Remove refunded from order workflow — align DB with app lifecycle. */
export async function up(db: Kysely<any>): Promise<void> {
  await sql`
    UPDATE orders
    SET status_id = (
          SELECT id FROM order_status WHERE status = 'cancelled' LIMIT 1
        ),
        updated_at = CURRENT_TIMESTAMP
    WHERE status_id IN (
      SELECT id FROM order_status WHERE status = 'refunded'
    )
  `.execute(db);

  await sql`DELETE FROM order_status WHERE status = 'refunded'`.execute(db);

  await sql`
    SELECT setval(
      pg_get_serial_sequence('order_status', 'id'),
      COALESCE((SELECT MAX(id) FROM order_status), 1)
    )
  `.execute(db);
}

export async function down(db: Kysely<any>): Promise<void> {
  await sql`
    INSERT INTO order_status (id, status)
    VALUES (6, 'refunded')
    ON CONFLICT (id) DO NOTHING
  `.execute(db);

  await sql`
    SELECT setval(
      pg_get_serial_sequence('order_status', 'id'),
      COALESCE((SELECT MAX(id) FROM order_status), 1)
    )
  `.execute(db);
}
