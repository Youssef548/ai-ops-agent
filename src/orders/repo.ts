import { pool } from '../lib/db.js';
import type {
  CursorKey,
  KeyedRow,
} from '../lib/interfaces/pagination.interface.js';
import { OrderStatuses } from './constants.js';
import type {
  Order,
  Payment,
  SyncEvent,
} from './interfaces/orders.interface.js';
import type {
  OrderRow,
  PaymentRow,
  SyncEventRow,
} from './interfaces/orders-rows.interface.js';

/** bigint columns arrive as strings; money must fit a JS number exactly. */
function cents(value: string, column: string): number {
  const n = Number(value);
  if (!Number.isSafeInteger(n)) {
    throw new Error(`${column} ${value} does not fit a safe integer`);
  }
  return n;
}

function toOrder(row: OrderRow): Order {
  return {
    id: row.id,
    external_id: row.external_id,
    store: row.store,
    total_cents: cents(row.total_cents, 'total_cents'),
    currency: row.currency,
    status: row.status,
    created_at: row.created_at.toISOString(),
  };
}

function toPayment(row: PaymentRow): Payment {
  return {
    id: row.id,
    provider_charge_id: row.provider_charge_id,
    amount_cents: cents(row.amount_cents, 'amount_cents'),
    currency: row.currency,
    refunded_cents: cents(row.refunded_cents, 'refunded_cents'),
    status: row.status,
    created_at: row.created_at.toISOString(),
  };
}

function toSyncEvent(row: SyncEventRow): SyncEvent {
  return {
    id: row.id,
    marketplace: row.marketplace,
    external_event_id: row.external_event_id,
    status: row.status,
    error_code: row.error_code,
    error_message: row.error_message,
    payload: row.payload,
    created_at: row.created_at.toISOString(),
  };
}

// The partial index orders_failed_created_idx is only used when the query text
// holds the literal `status = 'failed'`: a $n parameter would not match it, so
// the status is interpolated here, once, at module load.
const FAILED_ORDERS_FILTER = `status = '${OrderStatuses.FAILED}'`;

const ORDER_COLUMNS =
  'id, external_id, store, total_cents, currency, status, created_at, created_at::text AS created_at_text';

const EVENT_COLUMNS =
  'id, marketplace, external_event_id, status, error_code, error_message, payload, created_at, created_at::text AS created_at_text';

export async function findOrder(id: string): Promise<Order | null> {
  const { rows } = await pool.query<OrderRow>(
    `SELECT ${ORDER_COLUMNS} FROM orders WHERE id = $1`,
    [id],
  );
  return rows[0] ? toOrder(rows[0]) : null;
}

export async function orderExists(id: string): Promise<boolean> {
  const { rowCount } = await pool.query('SELECT 1 FROM orders WHERE id = $1', [
    id,
  ]);
  return rowCount === 1;
}

export async function listPayments(orderId: string): Promise<Payment[]> {
  const { rows } = await pool.query<PaymentRow>(
    `SELECT id, provider_charge_id, amount_cents, currency, refunded_cents, status, created_at
       FROM payments
      WHERE order_id = $1
      ORDER BY created_at ASC, id ASC`,
    [orderId],
  );
  return rows.map(toPayment);
}

/** Failed orders, newest first, `limit` rows after `after`. */
export async function listFailedOrders(
  limit: number,
  after: CursorKey | null,
): Promise<KeyedRow<Order>[]> {
  const { rows } = after
    ? await pool.query<OrderRow>(
        `SELECT ${ORDER_COLUMNS}
           FROM orders
          WHERE ${FAILED_ORDERS_FILTER}
            AND (created_at, id) < ($1::timestamptz, $2::bigint)
          ORDER BY created_at DESC, id DESC
          LIMIT $3`,
        [after.createdAt, after.id, limit],
      )
    : await pool.query<OrderRow>(
        `SELECT ${ORDER_COLUMNS}
           FROM orders
          WHERE ${FAILED_ORDERS_FILTER}
          ORDER BY created_at DESC, id DESC
          LIMIT $1`,
        [limit],
      );
  return rows.map((row) => ({
    item: toOrder(row),
    key: { createdAt: row.created_at_text, id: row.id },
  }));
}

/** Sync events of one order, newest first; served by sync_events_order_created_idx. */
export async function listOrderEvents(
  orderId: string,
  limit: number,
  after: CursorKey | null,
): Promise<KeyedRow<SyncEvent>[]> {
  const { rows } = after
    ? await pool.query<SyncEventRow>(
        `SELECT ${EVENT_COLUMNS}
           FROM sync_events
          WHERE order_id = $1
            AND (created_at, id) < ($2::timestamptz, $3::bigint)
          ORDER BY created_at DESC, id DESC
          LIMIT $4`,
        [orderId, after.createdAt, after.id, limit],
      )
    : await pool.query<SyncEventRow>(
        `SELECT ${EVENT_COLUMNS}
           FROM sync_events
          WHERE order_id = $1
          ORDER BY created_at DESC, id DESC
          LIMIT $2`,
        [orderId, limit],
      );
  return rows.map((row) => ({
    item: toSyncEvent(row),
    key: { createdAt: row.created_at_text, id: row.id },
  }));
}
