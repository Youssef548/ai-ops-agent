import { randomUUID } from 'node:crypto';
import { afterAll, describe, expect, it } from 'vitest';
import { closePool, pool } from '../src/lib/db.js';

afterAll(async () => {
  await closePool();
});

async function insertOrder(): Promise<number> {
  const { rows } = await pool.query<{ id: string }>(
    `INSERT INTO orders (external_id, store, total_cents, currency, status)
     VALUES ($1, 'test-store', 1000, 'USD', 'paid')
     RETURNING id`,
    [`test-${randomUUID()}`],
  );
  return Number(rows[0].id);
}

const insertAction = (orderId: number, status?: string, key?: string) =>
  pool.query(
    `INSERT INTO actions (order_id, type, params, reason, status, idempotency_key)
     VALUES ($1, 'refund', '{}', 'test', COALESCE($2, 'proposed'), COALESCE($3::uuid, gen_random_uuid()))
     RETURNING status, idempotency_key`,
    [orderId, status ?? null, key ?? null],
  );

describe('actions table safety constraints', () => {
  it('rejects a second action with the same idempotency_key', async () => {
    const orderId = await insertOrder();
    const key = randomUUID();
    // The first action is closed ('done') so the open-action unique index
    // cannot fire; only the idempotency_key can reject the second insert.
    await insertAction(orderId, 'done', key);
    await expect(insertAction(orderId, undefined, key)).rejects.toThrow(
      /duplicate key/,
    );
  });

  it("rejects an action with a status outside the allowed list ('paid')", async () => {
    const orderId = await insertOrder();
    await expect(insertAction(orderId, 'paid')).rejects.toThrow(
      /check constraint/,
    );
  });

  it("defaults a new action to 'proposed' with a generated idempotency_key", async () => {
    const orderId = await insertOrder();
    const { rows } = await pool.query<{
      status: string;
      idempotency_key: string;
    }>(
      `INSERT INTO actions (order_id, type, params, reason)
       VALUES ($1, 'resync', '{}', 'test')
       RETURNING status, idempotency_key`,
      [orderId],
    );
    expect(rows[0].status).toBe('proposed');
    expect(rows[0].idempotency_key).toMatch(/^[0-9a-f-]{36}$/);
  });
});
