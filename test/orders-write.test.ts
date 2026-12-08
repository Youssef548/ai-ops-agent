import { randomUUID } from 'node:crypto';
import { afterAll, describe, expect, it } from 'vitest';
import { closePool, pool } from '../src/lib/db.js';
import type { IdRow } from '../src/lib/interfaces/id-row.interface.js';
import { OrderStatuses, PaymentStatuses } from '../src/orders/constants.js';
import type { NewOrder, NewPayment } from '../src/orders/service.js';
import { addPayment, createOrder, getOrder } from '../src/orders/service.js';
import {
  CHARGE_ID_PREFIX,
  DEFAULT_CURRENCY,
  EXTERNAL_ID_PREFIX,
  PG_CHECK_VIOLATION,
  TEST_STORE,
} from './support/constants.js';
import { insertOrder, pgError } from './support/fixtures.js';
import {
  BIGINT_ID_PATTERN,
  DATABASE_CLOCK_TOLERANCE_MS,
  EARLIER_PAYMENT_CREATED_AT,
  FIRST_PAYMENT_AMOUNT_CENTS,
  LATER_PAYMENT_CREATED_AT,
  ORDER_CREATED_AT,
  ORDER_TOTAL_CENTS,
  PARTIAL_REFUND_CENTS,
  PAYMENT_COUNT,
  PG_FOREIGN_KEY_VIOLATION,
  REFUND_ABOVE_AMOUNT_CENTS,
  REFUND_LE_AMOUNT_CONSTRAINT,
  SECOND_PAYMENT_AMOUNT_CENTS,
  UNKNOWN_ORDER_ID,
} from './support/orders-write.constants.js';

const newPayment = (overrides: Partial<NewPayment> = {}): NewPayment => ({
  providerChargeId: `${CHARGE_ID_PREFIX}${randomUUID()}`,
  amountCents: FIRST_PAYMENT_AMOUNT_CENTS,
  currency: DEFAULT_CURRENCY,
  refundedCents: 0,
  status: PaymentStatuses.SUCCEEDED,
  ...overrides,
});

const newOrder = (overrides: Partial<NewOrder> = {}): NewOrder => ({
  externalId: `${EXTERNAL_ID_PREFIX}${randomUUID()}`,
  store: TEST_STORE,
  totalCents: ORDER_TOTAL_CENTS,
  currency: DEFAULT_CURRENCY,
  status: OrderStatuses.SYNCED,
  payments: [],
  ...overrides,
});

async function findOrderIds(externalId: string): Promise<string[]> {
  const { rows } = await pool.query<IdRow>(
    'SELECT id FROM orders WHERE external_id = $1',
    [externalId],
  );
  return rows.map((row) => row.id);
}

afterAll(async () => {
  await closePool();
});

describe('createOrder', () => {
  it('stores the order with all its payments and returns their ids as strings', async () => {
    const input = newOrder({
      createdAt: ORDER_CREATED_AT,
      payments: [
        newPayment({
          amountCents: SECOND_PAYMENT_AMOUNT_CENTS,
          refundedCents: PARTIAL_REFUND_CENTS,
          status: PaymentStatuses.PARTIALLY_REFUNDED,
          createdAt: LATER_PAYMENT_CREATED_AT,
        }),
        newPayment({ createdAt: EARLIER_PAYMENT_CREATED_AT }),
      ],
    });

    const created = await createOrder(input);

    expect(created.id).toMatch(BIGINT_ID_PATTERN);
    expect(created.paymentIds).toHaveLength(PAYMENT_COUNT);
    for (const id of created.paymentIds) expect(id).toMatch(BIGINT_ID_PATTERN);
    const stored = await getOrder(created.id);
    expect(stored).toMatchObject({
      external_id: input.externalId,
      store: TEST_STORE,
      total_cents: ORDER_TOTAL_CENTS,
      currency: DEFAULT_CURRENCY,
      status: OrderStatuses.SYNCED,
      created_at: ORDER_CREATED_AT,
    });
    // getOrder lists payments oldest first, the reverse of the input order
    expect(stored.payments.map((p) => p.id)).toEqual(
      [...created.paymentIds].reverse(),
    );
    expect(stored.payments[1]).toMatchObject({
      provider_charge_id: input.payments[0].providerChargeId,
      amount_cents: SECOND_PAYMENT_AMOUNT_CENTS,
      refunded_cents: PARTIAL_REFUND_CENTS,
      status: PaymentStatuses.PARTIALLY_REFUNDED,
      created_at: LATER_PAYMENT_CREATED_AT,
    });
  });

  it('stores an order without payments', async () => {
    const created = await createOrder(newOrder());

    expect(created.paymentIds).toEqual([]);
    expect((await getOrder(created.id)).payments).toEqual([]);
  });

  it('lets the database date an order and a payment that have no createdAt', async () => {
    const created = await createOrder(newOrder({ payments: [newPayment()] }));

    const stored = await getOrder(created.id);
    for (const createdAt of [
      stored.created_at,
      stored.payments[0].created_at,
    ]) {
      expect(Math.abs(Date.now() - new Date(createdAt).getTime())).toBeLessThan(
        DATABASE_CLOCK_TOLERANCE_MS,
      );
    }
  });

  it('stores nothing when one payment breaks a constraint', async () => {
    const input = newOrder({
      payments: [
        newPayment(),
        newPayment({ refundedCents: REFUND_ABOVE_AMOUNT_CENTS }),
      ],
    });

    const err = await pgError(createOrder(input));

    expect(err.code).toBe(PG_CHECK_VIOLATION);
    expect(err.constraint).toBe(REFUND_LE_AMOUNT_CONSTRAINT);
    expect(await findOrderIds(input.externalId)).toEqual([]);
  });
});

describe('addPayment', () => {
  it('adds a payment to an existing order and returns its id as a string', async () => {
    const orderId = await insertOrder();
    const input = newPayment({ createdAt: EARLIER_PAYMENT_CREATED_AT });

    const paymentId = await addPayment(orderId, input);

    expect(paymentId).toMatch(BIGINT_ID_PATTERN);
    const { payments } = await getOrder(orderId);
    expect(payments).toHaveLength(1);
    expect(payments[0]).toMatchObject({
      id: paymentId,
      provider_charge_id: input.providerChargeId,
      amount_cents: FIRST_PAYMENT_AMOUNT_CENTS,
      status: PaymentStatuses.SUCCEEDED,
      created_at: EARLIER_PAYMENT_CREATED_AT,
    });
  });

  it('rejects a payment for an order that does not exist', async () => {
    const err = await pgError(addPayment(UNKNOWN_ORDER_ID, newPayment()));

    expect(err.code).toBe(PG_FOREIGN_KEY_VIOLATION);
  });
});
