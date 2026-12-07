import { randomUUID } from 'node:crypto';
import { afterAll, describe, expect, it } from 'vitest';
import { closePool, pool } from '../src/lib/db.js';

afterAll(async () => {
  await closePool();
});

const CHECK_VIOLATION = '23514';
const UNIQUE_VIOLATION = '23505';

interface PgError {
  code: string;
  constraint?: string;
}

async function pgError(promise: Promise<unknown>): Promise<PgError> {
  try {
    await promise;
  } catch (err) {
    return err as PgError;
  }
  throw new Error('expected the query to be rejected, but it succeeded');
}

async function insertOrder(
  overrides: { currency?: string; status?: string; totalCents?: number } = {},
): Promise<number> {
  const { rows } = await pool.query<{ id: string }>(
    `INSERT INTO orders (external_id, store, total_cents, currency, status)
     VALUES ($1, 'test-store', $2, $3, $4)
     RETURNING id`,
    [
      `test-${randomUUID()}`,
      overrides.totalCents ?? 1000,
      overrides.currency ?? 'USD',
      overrides.status ?? 'paid',
    ],
  );
  return Number(rows[0].id);
}

const insertPayment = (
  orderId: number,
  o: {
    amountCents?: number;
    refundedCents?: number;
    currency?: string;
    status?: string;
  } = {},
) =>
  pool.query(
    `INSERT INTO payments (order_id, provider_charge_id, amount_cents, currency, refunded_cents, status)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING currency, refunded_cents`,
    [
      orderId,
      `ch_${randomUUID()}`,
      o.amountCents ?? 1000,
      o.currency ?? 'USD',
      o.refundedCents ?? 0,
      o.status ?? 'succeeded',
    ],
  );

const insertSyncEvent = (orderId: number, status: string) =>
  pool.query(
    `INSERT INTO sync_events (order_id, marketplace, external_event_id, status)
     VALUES ($1, 'test-market', $2, $3)`,
    [orderId, `evt_${randomUUID()}`, status],
  );

const insertAction = (orderId: number, type: string, status = 'proposed') =>
  pool.query(
    `INSERT INTO actions (order_id, type, params, reason, status)
     VALUES ($1, $2, '{}', 'test', $3)
     RETURNING id`,
    [orderId, type, status],
  );

describe('currency format', () => {
  it.each(['usd', 'US', 'USDX', 'U1D'])(
    "rejects orders.currency '%s'",
    async (currency) => {
      const err = await pgError(insertOrder({ currency }));
      expect(err.code).toBe(CHECK_VIOLATION);
      expect(err.constraint).toBe('orders_currency_fmt');
    },
  );

  it("accepts 'USD' and stores exactly three characters", async () => {
    const orderId = await insertOrder({ currency: 'USD' });
    const { rows } = await pool.query<{ currency: string; len: number }>(
      'SELECT currency, length(currency) AS len FROM orders WHERE id = $1',
      [orderId],
    );
    expect(rows[0].currency).toBe('USD');
    expect(rows[0].len).toBe(3);
  });

  it.each(['usd', 'US'])("rejects payments.currency '%s'", async (currency) => {
    const orderId = await insertOrder();
    const err = await pgError(insertPayment(orderId, { currency }));
    expect(err.code).toBe(CHECK_VIOLATION);
    expect(err.constraint).toBe('payments_currency_fmt');
  });

  it("accepts payments.currency 'EUR' without padding", async () => {
    const orderId = await insertOrder();
    const { rows } = await insertPayment(orderId, { currency: 'EUR' });
    expect(rows[0].currency).toBe('EUR');
  });
});

describe('refund amount', () => {
  it('rejects refunded_cents greater than amount_cents', async () => {
    const orderId = await insertOrder();
    const err = await pgError(
      insertPayment(orderId, { amountCents: 500, refundedCents: 501 }),
    );
    expect(err.code).toBe(CHECK_VIOLATION);
    expect(err.constraint).toBe('payments_refund_le_amount');
  });

  it('accepts refunded_cents equal to amount_cents', async () => {
    const orderId = await insertOrder();
    const { rows } = await insertPayment(orderId, {
      amountCents: 500,
      refundedCents: 500,
      status: 'refunded',
    });
    expect(Number(rows[0].refunded_cents)).toBe(500);
  });
});

describe('status CHECK constraints', () => {
  it('rejects an unknown orders.status and accepts a valid one', async () => {
    const err = await pgError(insertOrder({ status: 'shipped' }));
    expect(err.code).toBe(CHECK_VIOLATION);
    expect(err.constraint).toBe('orders_status_chk');
    await expect(insertOrder({ status: 'cancelled' })).resolves.toBeTypeOf(
      'number',
    );
  });

  it('rejects an unknown payments.status and accepts a valid one', async () => {
    const orderId = await insertOrder();
    const err = await pgError(insertPayment(orderId, { status: 'settled' }));
    expect(err.code).toBe(CHECK_VIOLATION);
    expect(err.constraint).toBe('payments_status_chk');
    await expect(
      insertPayment(orderId, { status: 'partially_refunded' }),
    ).resolves.toBeDefined();
  });

  it('rejects an unknown sync_events.status and accepts a valid one', async () => {
    const orderId = await insertOrder();
    const err = await pgError(insertSyncEvent(orderId, 'done'));
    expect(err.code).toBe(CHECK_VIOLATION);
    expect(err.constraint).toBe('sync_events_status_chk');
    await expect(insertSyncEvent(orderId, 'retrying')).resolves.toBeDefined();
  });
});

describe('one open action per order and type', () => {
  it('rejects a second open action with the same (order_id, type)', async () => {
    const orderId = await insertOrder();
    await insertAction(orderId, 'refund');
    const err = await pgError(insertAction(orderId, 'refund', 'approved'));
    expect(err.code).toBe(UNIQUE_VIOLATION);
    expect(err.constraint).toBe('actions_one_open_per_order_type');
  });

  it.each(['done', 'rejected'])(
    "allows a new open action once the first is '%s'",
    async (closedStatus) => {
      const orderId = await insertOrder();
      const { rows } = await insertAction(orderId, 'refund');
      await pool.query('UPDATE actions SET status = $1 WHERE id = $2', [
        closedStatus,
        rows[0].id,
      ]);
      await expect(insertAction(orderId, 'refund')).resolves.toBeDefined();
    },
  );

  it('allows an open action of a different type on the same order', async () => {
    const orderId = await insertOrder();
    await insertAction(orderId, 'refund');
    await expect(insertAction(orderId, 'resync')).resolves.toBeDefined();
  });
});

describe('non-negative money columns', () => {
  it('rejects a negative orders.total_cents', async () => {
    const err = await pgError(insertOrder({ totalCents: -1 }));
    expect(err.code).toBe(CHECK_VIOLATION);
    expect(err.constraint).toBe('orders_total_cents_check');
  });

  it('rejects a negative payments.amount_cents', async () => {
    const orderId = await insertOrder();
    const err = await pgError(insertPayment(orderId, { amountCents: -1 }));
    expect(err.code).toBe(CHECK_VIOLATION);
    expect(err.constraint).toBe('payments_amount_cents_check');
  });

  it('rejects a negative payments.refunded_cents', async () => {
    const orderId = await insertOrder();
    const err = await pgError(insertPayment(orderId, { refundedCents: -1 }));
    expect(err.code).toBe(CHECK_VIOLATION);
    expect(err.constraint).toBe('payments_refunded_cents_check');
  });
});
