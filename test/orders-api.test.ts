import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import {
  INVALID_CURSOR_MESSAGE,
  INVALID_REQUEST_MESSAGE,
  MAX_PAGE_SIZE,
} from '../src/lib/constants.js';
import { closePool, pool } from '../src/lib/db.js';
import { HttpStatuses } from '../src/lib/http-status.js';
import {
  ORDER_NOT_FOUND_MESSAGE,
  OrderStatuses,
  PaymentStatuses,
} from '../src/orders/constants.js';
import { SyncEventStatuses } from '../src/sync-events/constants.js';
import { DEFAULT_CURRENCY } from './support/constants.js';
import {
  IMPOSSIBLE_DATE_CURSOR_KEY,
  INVALID_IDS,
  NOT_A_CURSOR,
  toRawCursor,
} from './support/id-and-cursor.constants.js';
import {
  insertOrder,
  insertPayment,
  insertSyncEvent,
} from './support/fixtures.js';
import type { IdRow } from '../src/sync-events/interfaces/sync-events-rows.interface.js';
import type {
  PaymentItem,
  StatusItem,
} from './support/interfaces/orders-api.interface.js';
import {
  BAD_ID,
  CURSOR_PARAM_PATH,
  EVENT_1_CREATED_AT,
  EVENT_2_CREATED_AT,
  EVENT_3_CREATED_AT,
  EVENT_4_CREATED_AT,
  EVENT_5_CREATED_AT,
  EVENT_ERROR_CODE,
  EVENT_ERROR_MESSAGE,
  EVENT_MARKETPLACE,
  EVENT_PAYLOAD,
  EXPECTED_PAGE_SIZES,
  FAILED_EVENT,
  FAILED_MIDDLE_CREATED_AT,
  FAILED_NEWEST_CREATED_AT,
  FAILED_OLDEST_CREATED_AT,
  FAILED_PATH,
  FAILED_QUERY_ERRORS,
  FIRST_PAYMENT_AMOUNT_CENTS,
  FIRST_PAYMENT_CREATED_AT,
  HIGH_MICROS_CREATED_AT,
  ID_PARAM_PATH,
  LOW_MICROS_CREATED_AT,
  NOT_FAILED_CREATED_AT,
  OLD_EVENT_CREATED_AT,
  ORDER_CREATED_AT,
  ORDER_CREATED_AT_ISO,
  ORDER_TOTAL_CENTS,
  ORDERS_API_STORE,
  ORDERS_PATH,
  PAGE_QUERY_ERRORS,
  PAGE_SIZE_ONE,
  PAGE_SIZE_TWO,
  RECENT_EVENT_CREATED_AT,
  SAME_TIME_CREATED_AT,
  SECOND_PAYMENT_AMOUNT_CENTS,
  SECOND_PAYMENT_CREATED_AT,
  SECOND_PAYMENT_REFUNDED_CENTS,
  UNKNOWN_BIGINT_ID,
} from './support/orders-api.constants.js';

const app = createApp();

const INVALID_CURSOR_BODY = {
  error: INVALID_REQUEST_MESSAGE,
  issues: [{ path: CURSOR_PARAM_PATH, message: INVALID_CURSOR_MESSAGE }],
};

async function removeFixtures(): Promise<void> {
  const owned = `SELECT id FROM orders WHERE store = '${ORDERS_API_STORE}'`;
  await pool.query(`DELETE FROM sync_events WHERE order_id IN (${owned})`);
  await pool.query(`DELETE FROM payments WHERE order_id IN (${owned})`);
  await pool.query('DELETE FROM orders WHERE store = $1', [ORDERS_API_STORE]);
}

beforeAll(removeFixtures);

afterAll(async () => {
  await removeFixtures();
  await closePool();
});

describe('GET /orders/:id', () => {
  it('returns the order with its payments oldest first, money as numbers', async () => {
    const orderId = await insertOrder({
      store: ORDERS_API_STORE,
      createdAt: ORDER_CREATED_AT,
      status: OrderStatuses.PAID,
      totalCents: ORDER_TOTAL_CENTS,
    });
    const second = await insertPayment(orderId, {
      createdAt: SECOND_PAYMENT_CREATED_AT,
      amountCents: SECOND_PAYMENT_AMOUNT_CENTS,
      refundedCents: SECOND_PAYMENT_REFUNDED_CENTS,
    });
    const first = await insertPayment(orderId, {
      createdAt: FIRST_PAYMENT_CREATED_AT,
      amountCents: FIRST_PAYMENT_AMOUNT_CENTS,
    });

    const res = await request(app).get(`${ORDERS_PATH}/${orderId}`);

    expect(res.status).toBe(HttpStatuses.OK);
    expect(res.body).toMatchObject({
      id: orderId,
      store: ORDERS_API_STORE,
      total_cents: ORDER_TOTAL_CENTS,
      currency: DEFAULT_CURRENCY,
      status: OrderStatuses.PAID,
      created_at: ORDER_CREATED_AT_ISO,
    });
    expect(typeof res.body.external_id).toBe('string');
    expect(res.body.payments.map((p: PaymentItem) => p.id)).toEqual([
      first,
      second,
    ]);
    expect(res.body.payments[1]).toMatchObject({
      amount_cents: SECOND_PAYMENT_AMOUNT_CENTS,
      refunded_cents: SECOND_PAYMENT_REFUNDED_CENTS,
      currency: DEFAULT_CURRENCY,
      status: PaymentStatuses.SUCCEEDED,
    });
    expect(typeof res.body.payments[0].amount_cents).toBe('number');
  });

  it('returns payments: [] for an order without payments', async () => {
    const orderId = await insertOrder({
      store: ORDERS_API_STORE,
      createdAt: ORDER_CREATED_AT,
      status: OrderStatuses.PENDING,
    });
    const res = await request(app).get(`${ORDERS_PATH}/${orderId}`);
    expect(res.status).toBe(HttpStatuses.OK);
    expect(res.body.payments).toEqual([]);
  });

  it('returns 404 for an unknown id', async () => {
    const res = await request(app).get(`${ORDERS_PATH}/${UNKNOWN_BIGINT_ID}`);
    expect(res.status).toBe(HttpStatuses.NOT_FOUND);
    expect(res.body).toEqual({ error: ORDER_NOT_FOUND_MESSAGE });
  });

  it.each(INVALID_IDS)('returns 400 with issues for id %s', async (id) => {
    const res = await request(app).get(`${ORDERS_PATH}/${id}`);
    expect(res.status).toBe(HttpStatuses.BAD_REQUEST);
    expect(res.body.error).toBe(INVALID_REQUEST_MESSAGE);
    expect(res.body.issues[0].path).toBe(ID_PARAM_PATH);
  });
});

describe('GET /orders/failed', () => {
  it('is not read as an id and lists only failed orders, newest first', async () => {
    const oldest = await insertOrder({
      store: ORDERS_API_STORE,
      createdAt: FAILED_OLDEST_CREATED_AT,
      status: OrderStatuses.FAILED,
    });
    const newest = await insertOrder({
      store: ORDERS_API_STORE,
      createdAt: FAILED_NEWEST_CREATED_AT,
      status: OrderStatuses.FAILED,
    });
    const middle = await insertOrder({
      store: ORDERS_API_STORE,
      createdAt: FAILED_MIDDLE_CREATED_AT,
      status: OrderStatuses.FAILED,
    });
    const notFailed = await insertOrder({
      store: ORDERS_API_STORE,
      createdAt: NOT_FAILED_CREATED_AT,
      status: OrderStatuses.PAID,
    });

    const res = await request(app).get(`${FAILED_PATH}?limit=${MAX_PAGE_SIZE}`);

    expect(res.status).toBe(HttpStatuses.OK);
    const ids = res.body.items.map((o: IdRow) => o.id);
    expect(ids.slice(0, 3)).toEqual([newest, middle, oldest]);
    expect(ids).not.toContain(notFailed);
    expect(
      res.body.items.every(
        (o: StatusItem) => o.status === OrderStatuses.FAILED,
      ),
    ).toBe(true);
    expect(res.body).toHaveProperty('next_cursor');
  });

  it('paginates with the same created_at using the id tie-breaker', async () => {
    const [a, b, c] = [
      await insertOrder({
        store: ORDERS_API_STORE,
        createdAt: SAME_TIME_CREATED_AT,
        status: OrderStatuses.FAILED,
      }),
      await insertOrder({
        store: ORDERS_API_STORE,
        createdAt: SAME_TIME_CREATED_AT,
        status: OrderStatuses.FAILED,
      }),
      await insertOrder({
        store: ORDERS_API_STORE,
        createdAt: SAME_TIME_CREATED_AT,
        status: OrderStatuses.FAILED,
      }),
    ];

    const page1 = await request(app).get(
      `${FAILED_PATH}?limit=${PAGE_SIZE_TWO}`,
    );
    expect(page1.body.items.map((o: IdRow) => o.id)).toEqual([c, b]);
    const page2 = await request(app).get(
      `${FAILED_PATH}?limit=${PAGE_SIZE_ONE}&cursor=${page1.body.next_cursor}`,
    );
    expect(page2.body.items.map((o: IdRow) => o.id)).toEqual([a]);
  });

  it('returns the cursor as the invalid field for a cursor that is not one', async () => {
    const res = await request(app).get(`${FAILED_PATH}?cursor=${NOT_A_CURSOR}`);
    expect(res.status).toBe(HttpStatuses.BAD_REQUEST);
    expect(res.body).toEqual(INVALID_CURSOR_BODY);
  });

  it.each(FAILED_QUERY_ERRORS)('returns 400 for %s', async (qs) => {
    const res = await request(app).get(`${FAILED_PATH}?${qs}`);
    expect(res.status).toBe(HttpStatuses.BAD_REQUEST);
    expect(typeof res.body.error).toBe('string');
  });
});

describe('GET /orders/:id/events', () => {
  it('returns events newest first with snake_case fields', async () => {
    const orderId = await insertOrder({
      store: ORDERS_API_STORE,
      createdAt: ORDER_CREATED_AT,
      status: OrderStatuses.FAILED,
    });
    const old = await insertSyncEvent(orderId, {
      ...FAILED_EVENT,
      createdAt: OLD_EVENT_CREATED_AT,
    });
    const recent = await insertSyncEvent(orderId, {
      ...FAILED_EVENT,
      createdAt: RECENT_EVENT_CREATED_AT,
    });

    const res = await request(app).get(`${ORDERS_PATH}/${orderId}/events`);

    expect(res.status).toBe(HttpStatuses.OK);
    expect(res.body.next_cursor).toBeNull();
    expect(res.body.items.map((e: IdRow) => e.id)).toEqual([recent, old]);
    expect(res.body.items[0]).toMatchObject({
      marketplace: EVENT_MARKETPLACE,
      status: SyncEventStatuses.FAILED,
      error_code: EVENT_ERROR_CODE,
      error_message: EVENT_ERROR_MESSAGE,
      payload: EVENT_PAYLOAD,
    });
    expect(typeof res.body.items[0].external_event_id).toBe('string');
  });

  it('pages 2, 2, 1 without gaps or duplicates, including equal created_at', async () => {
    const orderId = await insertOrder({
      store: ORDERS_API_STORE,
      createdAt: ORDER_CREATED_AT,
      status: OrderStatuses.FAILED,
    });
    // Insert out of time order; e3 and e4 share the same created_at.
    const e1 = await insertSyncEvent(orderId, {
      ...FAILED_EVENT,
      createdAt: EVENT_1_CREATED_AT,
    });
    const e2 = await insertSyncEvent(orderId, {
      ...FAILED_EVENT,
      createdAt: EVENT_2_CREATED_AT,
    });
    const e3 = await insertSyncEvent(orderId, {
      ...FAILED_EVENT,
      createdAt: EVENT_3_CREATED_AT,
    });
    const e4 = await insertSyncEvent(orderId, {
      ...FAILED_EVENT,
      createdAt: EVENT_4_CREATED_AT,
    });
    const e5 = await insertSyncEvent(orderId, {
      ...FAILED_EVENT,
      createdAt: EVENT_5_CREATED_AT,
    });
    const expected = [e5, e4, e3, e2, e1];

    const seen: string[] = [];
    const sizes: number[] = [];
    let cursor: string | null = null;
    for (let i = 0; i < expected.length; i++) {
      const url: string = `${ORDERS_PATH}/${orderId}/events?limit=${PAGE_SIZE_TWO}${cursor ? `&cursor=${cursor}` : ''}`;
      const res = await request(app).get(url);
      expect(res.status).toBe(HttpStatuses.OK);
      sizes.push(res.body.items.length);
      seen.push(...res.body.items.map((e: IdRow) => e.id));
      cursor = res.body.next_cursor;
      if (cursor === null) break;
    }

    expect(sizes).toEqual(EXPECTED_PAGE_SIZES);
    expect(cursor).toBeNull();
    expect(seen).toEqual(expected);
  });

  it('keeps microsecond precision across pages', async () => {
    const orderId = await insertOrder({
      store: ORDERS_API_STORE,
      createdAt: ORDER_CREATED_AT,
      status: OrderStatuses.FAILED,
    });
    const low = await insertSyncEvent(orderId, {
      ...FAILED_EVENT,
      createdAt: LOW_MICROS_CREATED_AT,
    });
    const high = await insertSyncEvent(orderId, {
      ...FAILED_EVENT,
      createdAt: HIGH_MICROS_CREATED_AT,
    });

    const eventsPath = `${ORDERS_PATH}/${orderId}/events`;
    const page1 = await request(app).get(
      `${eventsPath}?limit=${PAGE_SIZE_ONE}`,
    );
    expect(page1.body.items.map((e: IdRow) => e.id)).toEqual([high]);
    const page2 = await request(app).get(
      `${eventsPath}?limit=${PAGE_SIZE_ONE}&cursor=${page1.body.next_cursor}`,
    );
    expect(page2.body.items.map((e: IdRow) => e.id)).toEqual([low]);
    expect(page2.body.next_cursor).toBeNull();
  });

  it('returns 200 with no items for an order without events', async () => {
    const orderId = await insertOrder({
      store: ORDERS_API_STORE,
      createdAt: ORDER_CREATED_AT,
      status: OrderStatuses.PAID,
    });
    const res = await request(app).get(`${ORDERS_PATH}/${orderId}/events`);
    expect(res.status).toBe(HttpStatuses.OK);
    expect(res.body).toEqual({ items: [], next_cursor: null });
  });

  it('returns 404 for an unknown order', async () => {
    const res = await request(app).get(
      `${ORDERS_PATH}/${UNKNOWN_BIGINT_ID}/events`,
    );
    expect(res.status).toBe(HttpStatuses.NOT_FOUND);
    expect(res.body).toEqual({ error: ORDER_NOT_FOUND_MESSAGE });
  });

  it('returns 400 for a bad id', async () => {
    const res = await request(app).get(`${ORDERS_PATH}/${BAD_ID}/events`);
    expect(res.status).toBe(HttpStatuses.BAD_REQUEST);
  });

  it.each(PAGE_QUERY_ERRORS)('returns 400 for %s', async (qs) => {
    const orderId = await insertOrder({
      store: ORDERS_API_STORE,
      createdAt: ORDER_CREATED_AT,
      status: OrderStatuses.PAID,
    });
    const res = await request(app).get(
      `${ORDERS_PATH}/${orderId}/events?${qs}`,
    );
    expect(res.status).toBe(HttpStatuses.BAD_REQUEST);
    expect(typeof res.body.error).toBe('string');
  });

  it('returns 400 for a well-formed cursor with an impossible date', async () => {
    const orderId = await insertOrder({
      store: ORDERS_API_STORE,
      createdAt: ORDER_CREATED_AT,
      status: OrderStatuses.PAID,
    });
    const cursor = toRawCursor(IMPOSSIBLE_DATE_CURSOR_KEY);
    const res = await request(app).get(
      `${ORDERS_PATH}/${orderId}/events?cursor=${cursor}`,
    );
    expect(res.status).toBe(HttpStatuses.BAD_REQUEST);
    expect(res.body).toEqual(INVALID_CURSOR_BODY);
  });
});
