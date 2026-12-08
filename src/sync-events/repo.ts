import { pool } from '../lib/db.js';
import type { NewSyncEventRow } from './interfaces/sync-events.interface.js';
import type { IdRow } from './interfaces/sync-events-rows.interface.js';

export async function findOrderIdByExternalId(
  externalId: string,
): Promise<string | null> {
  const { rows } = await pool.query<IdRow>(
    'SELECT id FROM orders WHERE external_id = $1',
    [externalId],
  );
  return rows[0]?.id ?? null;
}

/** Returns the new row id, or null when (marketplace, external_event_id) already exists. */
export async function insertEventIfNew(
  row: NewSyncEventRow,
): Promise<string | null> {
  const { rows } = await pool.query<IdRow>(
    `INSERT INTO sync_events (order_id, marketplace, external_event_id, status, error_code, error_message, payload)
     VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb)
     ON CONFLICT (marketplace, external_event_id) DO NOTHING
     RETURNING id`,
    [
      row.orderId,
      row.marketplace,
      row.externalEventId,
      row.status,
      row.errorCode,
      row.errorMessage,
      JSON.stringify(row.payload),
    ],
  );
  return rows.length === 1 ? rows[0].id : null;
}
