import { describe, expect, it } from 'vitest';
import { buildSeedData } from '../scripts/seed/build.js';
import {
  FAILURE_EVERY,
  FAILURE_TYPE_ORDER,
  FailureErrorCodes,
  FailureTypes,
  ORDER_WINDOW_DAYS,
  SEED_REF_DATE,
} from '../scripts/seed/constants.js';
import type { FailureType } from '../scripts/seed/constants.js';
import type { SeedOrder } from '../scripts/seed/interfaces/seed.interface.js';
import { OrderStatuses, PaymentStatuses } from '../src/orders/constants.js';
import { SyncEventStatuses } from '../src/sync-events/constants.js';
import { syncEventInput } from '../src/sync-events/schemas/sync-event.schema.js';
import {
  COUNT_WITH_ONE_FAILURE,
  COUNT_WITHOUT_FAILURE,
  CUSTOM_COUNT,
  CUSTOM_EXPECTED_BY_FAILURE_TYPE,
  CUSTOM_EXPECTED_FAILED,
  CUSTOM_FAIL_EVERY,
  DAYS_TO_MILLIS,
  EXPECTED_BY_FAILURE_TYPE,
  EXPECTED_DUPLICATE_DELIVERIES,
  EXPECTED_EVENT_DELIVERIES,
  EXPECTED_FAILED,
  EXPECTED_SYNCED,
  FIRST_FAILED_ORDER_ID,
  FIRST_ORDER_ID,
  FIRST_ORDER_ID_FAILING_EVERY_FIFTH,
  SEED_TEST_COUNT,
  SEED_TEST_OTHER_SEED,
  SEED_TEST_SEED,
  SEED_TEST_STORE,
} from './support/seed.constants.js';

const options = {
  store: SEED_TEST_STORE,
  seed: SEED_TEST_SEED,
  count: SEED_TEST_COUNT,
};
const data = buildSeedData(options);

const ordersOfType = (type: FailureType) =>
  data.orders.filter((o) => o.failureType === type);
const paymentOf = (externalId: string) =>
  data.orders.find((o) => o.externalId === externalId)!.payments[0];
const paymentsOf = (order: SeedOrder) => order.payments;
const eventsOf = (externalId: string) =>
  data.events.filter((e) => e.orderExternalId === externalId);

describe('buildSeedData', () => {
  it('builds one order and one payment per count, and every delivery of every event', () => {
    expect(data.orders).toHaveLength(SEED_TEST_COUNT);
    expect(data.orders.flatMap(paymentsOf)).toHaveLength(SEED_TEST_COUNT);
    expect(data.events).toHaveLength(EXPECTED_EVENT_DELIVERIES);
  });

  it('names orders by index and gives every order a distinct id, charge and event', () => {
    expect(data.orders[0].externalId).toBe(FIRST_ORDER_ID);
    expect(new Set(data.orders.map((o) => o.externalId)).size).toBe(
      SEED_TEST_COUNT,
    );
    expect(
      new Set(data.orders.flatMap(paymentsOf).map((p) => p.providerChargeId))
        .size,
    ).toBe(SEED_TEST_COUNT);
    expect(new Set(data.events.map((e) => e.externalEventId)).size).toBe(
      SEED_TEST_COUNT,
    );
  });

  it('fails every 10th order and rotates the six types (9, 9, 8, 8, 8, 8)', () => {
    const failed = data.orders.filter((o) => o.failureType !== null);
    expect(failed).toHaveLength(EXPECTED_FAILED);
    expect(failed[0].externalId).toBe(FIRST_FAILED_ORDER_ID);
    expect(failed.every((o) => o.status === OrderStatuses.FAILED)).toBe(true);
    expect(FAILURE_TYPE_ORDER.map((t) => ordersOfType(t).length)).toEqual(
      EXPECTED_BY_FAILURE_TYPE,
    );
  });

  it('syncs the other orders: succeeded payment in full, one succeeded event', () => {
    const synced = data.orders.filter((o) => o.failureType === null);
    expect(synced).toHaveLength(EXPECTED_SYNCED);
    for (const order of synced) {
      expect(order.status).toBe(OrderStatuses.SYNCED);
      expect(paymentOf(order.externalId)).toMatchObject({
        status: PaymentStatuses.SUCCEEDED,
        amountCents: order.totalCents,
        currency: order.currency,
        refundedCents: 0,
      });
      const events = eventsOf(order.externalId);
      expect(events).toHaveLength(1);
      expect(events[0].status).toBe(SyncEventStatuses.SUCCEEDED);
      expect(events[0].errorCode).toBeUndefined();
    }
  });

  it('gives every failed order a failed event with its error code and a message', () => {
    for (const type of FAILURE_TYPE_ORDER) {
      for (const order of ordersOfType(type)) {
        for (const event of eventsOf(order.externalId)) {
          expect(event.status).toBe(SyncEventStatuses.FAILED);
          expect(event.errorCode).toBe(FailureErrorCodes[type]);
          expect(event.errorMessage?.length).toBeGreaterThan(0);
        }
      }
    }
  });

  it('charges the rate-limited order in full and records the 429', () => {
    for (const order of ordersOfType(FailureTypes.RATE_LIMIT_AFTER_CHARGE)) {
      expect(paymentOf(order.externalId)).toMatchObject({
        status: PaymentStatuses.SUCCEEDED,
        amountCents: order.totalCents,
      });
      expect(eventsOf(order.externalId)[0].payload).toMatchObject({
        httpStatus: 429,
        retryAfterSeconds: expect.any(Number),
        attempt: expect.any(Number),
        occurredAt: expect.any(String),
      });
    }
  });

  it('delivers a duplicate webhook twice under one externalEventId', () => {
    const orders = ordersOfType(FailureTypes.DUPLICATE_WEBHOOK);
    expect(orders).toHaveLength(EXPECTED_DUPLICATE_DELIVERIES);
    for (const order of orders) {
      const events = eventsOf(order.externalId);
      expect(events).toHaveLength(2);
      expect(events[0].externalEventId).toBe(events[1].externalEventId);
      expect(events[0].payload.deliveries).toHaveLength(2);
      expect(paymentOf(order.externalId).status).toBe(
        PaymentStatuses.SUCCEEDED,
      );
    }
  });

  it('records the sku the supplier could not ship', () => {
    for (const order of ordersOfType(FailureTypes.SUPPLIER_OUT_OF_STOCK)) {
      expect(eventsOf(order.externalId)[0].payload).toMatchObject({
        sku: expect.any(String),
        requested: expect.any(Number),
        available: 0,
      });
    }
  });

  it('records the expired token with a 401', () => {
    for (const order of ordersOfType(FailureTypes.EXPIRED_TOKEN)) {
      expect(eventsOf(order.externalId)[0].payload).toMatchObject({
        httpStatus: 401,
        tokenExpiredAt: expect.any(String),
      });
    }
  });

  it('charges a currency mismatch in another currency than the order', () => {
    for (const order of ordersOfType(FailureTypes.CURRENCY_MISMATCH)) {
      const payment = paymentOf(order.externalId);
      expect(payment.currency).not.toBe(order.currency);
      expect(eventsOf(order.externalId)[0].payload).toMatchObject({
        orderCurrency: order.currency,
        paymentCurrency: payment.currency,
      });
    }
  });

  it('refunds a partial refund by more than 0 and less than the amount', () => {
    for (const order of ordersOfType(FailureTypes.PARTIAL_REFUND_ISSUED)) {
      const payment = paymentOf(order.externalId);
      expect(payment.status).toBe(PaymentStatuses.PARTIALLY_REFUNDED);
      expect(payment.refundedCents).toBeGreaterThan(0);
      expect(payment.refundedCents).toBeLessThan(payment.amountCents);
      expect(eventsOf(order.externalId)[0].payload).toMatchObject({
        refundedCents: payment.refundedCents,
        amountCents: payment.amountCents,
      });
    }
  });

  it('builds events the ingest schema accepts', () => {
    for (const event of data.events) {
      expect(syncEventInput.safeParse(event).success).toBe(true);
    }
  });

  it('dates every order in the 90 days before the reference date', () => {
    const newest = new Date(SEED_REF_DATE).getTime();
    const oldest = newest - ORDER_WINDOW_DAYS * DAYS_TO_MILLIS;
    for (const order of data.orders) {
      const created = new Date(order.createdAt!).getTime();
      expect(created).toBeLessThanOrEqual(newest);
      expect(created).toBeGreaterThanOrEqual(oldest);
    }
  });

  it('gives the same rows for the same seed and other rows for another seed', () => {
    expect(buildSeedData(options)).toEqual(data);
    expect(
      buildSeedData({ ...options, seed: SEED_TEST_OTHER_SEED }),
    ).not.toEqual(data);
  });

  it('fails nothing below 10 orders and starts with the rate limit at the 10th', () => {
    const before = buildSeedData({ ...options, count: COUNT_WITHOUT_FAILURE });
    expect(before.orders.every((o) => o.failureType === null)).toBe(true);
    const at = buildSeedData({ ...options, count: COUNT_WITH_ONE_FAILURE });
    expect(at.orders.map((o) => o.failureType).filter(Boolean)).toEqual([
      FailureTypes.RATE_LIMIT_AFTER_CHARGE,
    ]);
  });

  it('fails every failEvery-th order when failEvery is given, and every 10th when it is left out', () => {
    const custom = buildSeedData({
      ...options,
      count: CUSTOM_COUNT,
      failEvery: CUSTOM_FAIL_EVERY,
    });
    const failed = custom.orders.filter((o) => o.failureType !== null);
    expect(custom.orders).toHaveLength(CUSTOM_COUNT);
    expect(failed).toHaveLength(CUSTOM_EXPECTED_FAILED);
    expect(failed[0].externalId).toBe(FIRST_ORDER_ID_FAILING_EVERY_FIFTH);
    expect(
      FAILURE_TYPE_ORDER.map(
        (t) => failed.filter((o) => o.failureType === t).length,
      ),
    ).toEqual(CUSTOM_EXPECTED_BY_FAILURE_TYPE);
    expect(buildSeedData({ ...options, failEvery: FAILURE_EVERY })).toEqual(
      data,
    );
  });
});
