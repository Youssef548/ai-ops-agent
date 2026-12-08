import type { IdRow } from '../../src/sync-events/interfaces/sync-events-rows.interface.js';
import { randomUUID } from 'node:crypto';
import { pool } from '../../src/lib/db.js';
import { ActionStatuses, ActionTypes } from '../../src/actions/constants.js';
import { OrderStatuses, PaymentStatuses } from '../../src/orders/constants.js';
import { SyncEventStatuses } from '../../src/sync-events/constants.js';
import {
  CHARGE_ID_PREFIX,
  DEFAULT_CURRENCY,
  DEFAULT_PAYMENT_AMOUNT_CENTS,
  DEFAULT_REFUNDED_CENTS,
  DEFAULT_TOTAL_CENTS,
  EXTERNAL_ID_PREFIX,
  SYNC_EVENT_ID_PREFIX,
  TEST_ACTION_REASON,
  TEST_MARKETPLACE,
  TEST_STORE,
} from './constants.js';
import type { PgError } from './interfaces/db-errors.interface.js';
import type {
  ActionFixtureOptions,
  OrderFixtureOptions,
  PaymentFixtureOptions,
  PaymentRow,
  SyncEventFixtureOptions,
} from './interfaces/fixtures.interface.js';

// Every insert* returns the new row's id as a string: pg returns bigint as string.

export async function insertOrder(
  options: OrderFixtureOptions = {},
): Promise<string> {
  const {
    externalId = `${EXTERNAL_ID_PREFIX}${randomUUID()}`,
    store = TEST_STORE,
    createdAt = null,
    currency = DEFAULT_CURRENCY,
    status = OrderStatuses.PAID,
    totalCents = DEFAULT_TOTAL_CENTS,
  } = options;
  const { rows } = await pool.query<IdRow>(
    `INSERT INTO orders (external_id, store, total_cents, currency, status, created_at)
     VALUES ($1, $2, $3, $4, $5, COALESCE($6::timestamptz, now()))
     RETURNING id`,
    [externalId, store, totalCents, currency, status, createdAt],
  );
  return rows[0].id;
}

export async function insertPayment(
  orderId: string,
  options: PaymentFixtureOptions = {},
): Promise<string> {
  const {
    createdAt = null,
    amountCents = DEFAULT_PAYMENT_AMOUNT_CENTS,
    refundedCents = DEFAULT_REFUNDED_CENTS,
    currency = DEFAULT_CURRENCY,
    status = PaymentStatuses.SUCCEEDED,
  } = options;
  const { rows } = await pool.query<IdRow>(
    `INSERT INTO payments (order_id, provider_charge_id, amount_cents, currency, refunded_cents, status, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, COALESCE($7::timestamptz, now()))
     RETURNING id`,
    [
      orderId,
      `${CHARGE_ID_PREFIX}${randomUUID()}`,
      amountCents,
      currency,
      refundedCents,
      status,
      createdAt,
    ],
  );
  return rows[0].id;
}

export async function selectPayment(paymentId: string): Promise<PaymentRow> {
  const { rows } = await pool.query<PaymentRow>(
    'SELECT currency, refunded_cents FROM payments WHERE id = $1',
    [paymentId],
  );
  return rows[0];
}

export async function insertSyncEvent(
  orderId: string,
  options: SyncEventFixtureOptions = {},
): Promise<string> {
  const {
    status = SyncEventStatuses.SUCCEEDED,
    marketplace = TEST_MARKETPLACE,
    externalEventId = `${SYNC_EVENT_ID_PREFIX}${randomUUID()}`,
    errorCode = null,
    errorMessage = null,
    payload = {},
    createdAt = null,
  } = options;
  const { rows } = await pool.query<IdRow>(
    `INSERT INTO sync_events (order_id, marketplace, external_event_id, status, error_code, error_message, payload, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, COALESCE($8::timestamptz, now()))
     RETURNING id`,
    [
      orderId,
      marketplace,
      externalEventId,
      status,
      errorCode,
      errorMessage,
      JSON.stringify(payload),
      createdAt,
    ],
  );
  return rows[0].id;
}

export async function insertAction(
  orderId: string,
  options: ActionFixtureOptions = {},
): Promise<string> {
  const {
    type = ActionTypes.REFUND,
    status = ActionStatuses.PROPOSED,
    idempotencyKey = randomUUID(),
  } = options;
  const { rows } = await pool.query<IdRow>(
    `INSERT INTO actions (order_id, type, params, reason, status, idempotency_key)
     VALUES ($1, $2, '{}', $3, $4, $5)
     RETURNING id`,
    [orderId, type, TEST_ACTION_REASON, status, idempotencyKey],
  );
  return rows[0].id;
}

// Resolves with the error a query is rejected with; fails if it succeeds.
export async function pgError(promise: Promise<unknown>): Promise<PgError> {
  try {
    await promise;
  } catch (err) {
    return err as PgError;
  }
  throw new Error('expected the query to be rejected, but it succeeded');
}
