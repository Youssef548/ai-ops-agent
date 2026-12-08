import type { PoolClient } from 'pg';
import { pool } from '../../src/lib/db.js';
import type { SeedOrder, SeedPayment } from './interfaces/seed.interface.js';

// The only file of the seed script that holds SQL.

/**
 * Runs `work` on one client inside BEGIN/COMMIT; any error rolls back and
 * rethrows. The client is always released.
 */
export async function withTransaction<T>(
  work: (client: PoolClient) => Promise<T>,
): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await work(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

/** Removes a store's orders and everything that refers to them, children first. */
export async function deleteStore(
  client: PoolClient,
  store: string,
): Promise<void> {
  const owned = 'SELECT id FROM orders WHERE store = $1';
  await client.query(`DELETE FROM sync_events WHERE order_id IN (${owned})`, [
    store,
  ]);
  await client.query(`DELETE FROM actions WHERE order_id IN (${owned})`, [
    store,
  ]);
  await client.query(`DELETE FROM payments WHERE order_id IN (${owned})`, [
    store,
  ]);
  await client.query('DELETE FROM orders WHERE store = $1', [store]);
}

export async function insertOrders(
  client: PoolClient,
  orders: SeedOrder[],
): Promise<void> {
  await client.query(
    `INSERT INTO orders (external_id, store, total_cents, currency, status, created_at)
     SELECT * FROM unnest($1::text[], $2::text[], $3::bigint[], $4::text[], $5::text[], $6::timestamptz[])`,
    [
      orders.map((o) => o.externalId),
      orders.map((o) => o.store),
      orders.map((o) => o.totalCents),
      orders.map((o) => o.currency),
      orders.map((o) => o.status),
      orders.map((o) => o.createdAt),
    ],
  );
}

/** Each payment finds its order by external id, so the orders must be inserted first. */
export async function insertPayments(
  client: PoolClient,
  payments: SeedPayment[],
): Promise<void> {
  await client.query(
    `INSERT INTO payments (order_id, provider_charge_id, amount_cents, currency, refunded_cents, status, created_at)
     SELECT o.id, p.provider_charge_id, p.amount_cents, p.currency, p.refunded_cents, p.status, p.created_at
     FROM unnest($1::text[], $2::text[], $3::bigint[], $4::text[], $5::bigint[], $6::text[], $7::timestamptz[])
       AS p(order_external_id, provider_charge_id, amount_cents, currency, refunded_cents, status, created_at)
     JOIN orders o ON o.external_id = p.order_external_id`,
    [
      payments.map((p) => p.orderExternalId),
      payments.map((p) => p.providerChargeId),
      payments.map((p) => p.amountCents),
      payments.map((p) => p.currency),
      payments.map((p) => p.refundedCents),
      payments.map((p) => p.status),
      payments.map((p) => p.createdAt),
    ],
  );
}
