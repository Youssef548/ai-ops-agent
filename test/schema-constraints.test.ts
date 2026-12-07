import { afterAll, describe, expect, it } from 'vitest';
import { closePool, pool } from '../src/lib/db.js';
import {
  ActionStatus,
  ActionStatuses,
  ActionTypes,
} from '../src/actions/constants.js';
import {
  OrderStatus,
  OrderStatuses,
  PaymentStatus,
  PaymentStatuses,
} from '../src/orders/constants.js';
import {
  SyncEventStatus,
  SyncEventStatuses,
} from '../src/sync-events/constants.js';
import {
  CURRENCY_LENGTH,
  DEFAULT_CURRENCY,
  PG_CHECK_VIOLATION,
  PG_UNIQUE_VIOLATION,
} from './support/constants.js';
import {
  insertAction,
  insertOrder,
  insertPayment,
  insertSyncEvent,
  pgError,
  selectPayment,
} from './support/fixtures.js';
import type { CurrencyLengthRow } from './support/interfaces/fixtures.interface.js';

afterAll(async () => {
  await closePool();
});

// Invalid on purpose throughout: values outside the allowed sets, bad
// currency formats and negative amounts, so the type is cast where it forbids them.
const INVALID_ORDER_STATUS = 'shipped' as OrderStatus;
const INVALID_PAYMENT_STATUS = 'settled' as PaymentStatus;
const INVALID_SYNC_EVENT_STATUS = 'done' as SyncEventStatus;

describe('currency format', () => {
  // Invalid on purpose: lowercase, too short, too long, digit instead of a letter.
  it.each(['usd', 'US', 'USDX', 'U1D'])(
    "rejects orders.currency '%s'",
    async (currency) => {
      const err = await pgError(insertOrder({ currency }));
      expect(err.code).toBe(PG_CHECK_VIOLATION);
      expect(err.constraint).toBe('orders_currency_fmt');
    },
  );

  it("accepts 'USD' and stores exactly three characters", async () => {
    const orderId = await insertOrder({ currency: DEFAULT_CURRENCY });
    const { rows } = await pool.query<CurrencyLengthRow>(
      'SELECT currency, length(currency) AS len FROM orders WHERE id = $1',
      [orderId],
    );
    expect(rows[0].currency).toBe(DEFAULT_CURRENCY);
    expect(rows[0].len).toBe(CURRENCY_LENGTH);
  });

  // Invalid on purpose: lowercase and too short.
  it.each(['usd', 'US'])("rejects payments.currency '%s'", async (currency) => {
    const orderId = await insertOrder();
    const err = await pgError(insertPayment(orderId, { currency }));
    expect(err.code).toBe(PG_CHECK_VIOLATION);
    expect(err.constraint).toBe('payments_currency_fmt');
  });

  it("accepts payments.currency 'EUR' without padding", async () => {
    const orderId = await insertOrder();
    const paymentId = await insertPayment(orderId, { currency: 'EUR' });
    expect((await selectPayment(paymentId)).currency).toBe('EUR');
  });
});

describe('refund amount', () => {
  it('rejects refunded_cents greater than amount_cents', async () => {
    const orderId = await insertOrder();
    const err = await pgError(
      insertPayment(orderId, { amountCents: 500, refundedCents: 501 }),
    );
    expect(err.code).toBe(PG_CHECK_VIOLATION);
    expect(err.constraint).toBe('payments_refund_le_amount');
  });

  it('accepts refunded_cents equal to amount_cents', async () => {
    const orderId = await insertOrder();
    const paymentId = await insertPayment(orderId, {
      amountCents: 500,
      refundedCents: 500,
      status: PaymentStatuses.REFUNDED,
    });
    expect(Number((await selectPayment(paymentId)).refunded_cents)).toBe(500);
  });
});

describe('status CHECK constraints', () => {
  it('rejects an unknown orders.status and accepts a valid one', async () => {
    const err = await pgError(insertOrder({ status: INVALID_ORDER_STATUS }));
    expect(err.code).toBe(PG_CHECK_VIOLATION);
    expect(err.constraint).toBe('orders_status_chk');
    await expect(
      insertOrder({ status: OrderStatuses.CANCELLED }),
    ).resolves.toBeTypeOf('string');
  });

  it('rejects an unknown payments.status and accepts a valid one', async () => {
    const orderId = await insertOrder();
    const err = await pgError(
      insertPayment(orderId, { status: INVALID_PAYMENT_STATUS }),
    );
    expect(err.code).toBe(PG_CHECK_VIOLATION);
    expect(err.constraint).toBe('payments_status_chk');
    await expect(
      insertPayment(orderId, { status: PaymentStatuses.PARTIALLY_REFUNDED }),
    ).resolves.toBeTypeOf('string');
  });

  it('rejects an unknown sync_events.status and accepts a valid one', async () => {
    const orderId = await insertOrder();
    const err = await pgError(
      insertSyncEvent(orderId, { status: INVALID_SYNC_EVENT_STATUS }),
    );
    expect(err.code).toBe(PG_CHECK_VIOLATION);
    expect(err.constraint).toBe('sync_events_status_chk');
    await expect(
      insertSyncEvent(orderId, { status: SyncEventStatuses.RETRYING }),
    ).resolves.toBeTypeOf('string');
  });
});

describe('one open action per order and type', () => {
  it('rejects a second open action with the same (order_id, type)', async () => {
    const orderId = await insertOrder();
    await insertAction(orderId, { type: ActionTypes.REFUND });
    const err = await pgError(
      insertAction(orderId, {
        type: ActionTypes.REFUND,
        status: ActionStatuses.APPROVED,
      }),
    );
    expect(err.code).toBe(PG_UNIQUE_VIOLATION);
    expect(err.constraint).toBe('actions_one_open_per_order_type');
  });

  it.each<ActionStatus>([ActionStatuses.DONE, ActionStatuses.REJECTED])(
    "allows a new open action once the first is '%s'",
    async (closedStatus) => {
      const orderId = await insertOrder();
      const actionId = await insertAction(orderId, {
        type: ActionTypes.REFUND,
      });
      await pool.query('UPDATE actions SET status = $1 WHERE id = $2', [
        closedStatus,
        actionId,
      ]);
      await expect(
        insertAction(orderId, { type: ActionTypes.REFUND }),
      ).resolves.toBeTypeOf('string');
    },
  );

  it('allows an open action of a different type on the same order', async () => {
    const orderId = await insertOrder();
    await insertAction(orderId, { type: ActionTypes.REFUND });
    await expect(
      insertAction(orderId, { type: ActionTypes.RESYNC }),
    ).resolves.toBeTypeOf('string');
  });
});

describe('non-negative money columns', () => {
  it('rejects a negative orders.total_cents', async () => {
    const err = await pgError(insertOrder({ totalCents: -1 }));
    expect(err.code).toBe(PG_CHECK_VIOLATION);
    expect(err.constraint).toBe('orders_total_cents_check');
  });

  it('rejects a negative payments.amount_cents', async () => {
    const orderId = await insertOrder();
    const err = await pgError(insertPayment(orderId, { amountCents: -1 }));
    expect(err.code).toBe(PG_CHECK_VIOLATION);
    expect(err.constraint).toBe('payments_amount_cents_check');
  });

  it('rejects a negative payments.refunded_cents', async () => {
    const orderId = await insertOrder();
    const err = await pgError(insertPayment(orderId, { refundedCents: -1 }));
    expect(err.code).toBe(PG_CHECK_VIOLATION);
    expect(err.constraint).toBe('payments_refunded_cents_check');
  });
});
