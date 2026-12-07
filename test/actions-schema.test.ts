import { randomUUID } from 'node:crypto';
import { afterAll, describe, expect, it } from 'vitest';
import { closePool, pool } from '../src/lib/db.js';
import {
  ActionStatus,
  ActionStatuses,
  ActionTypes,
} from '../src/actions/constants.js';
import {
  PG_CHECK_VIOLATION,
  PG_UNIQUE_VIOLATION,
  TEST_ACTION_REASON,
  UUID_PATTERN,
} from './support/constants.js';
import { insertAction, insertOrder, pgError } from './support/fixtures.js';
import type { ActionDefaultsRow } from './support/interfaces/fixtures.interface.js';

afterAll(async () => {
  await closePool();
});

describe('actions table safety constraints', () => {
  it('rejects a second action with the same idempotency_key', async () => {
    const orderId = await insertOrder();
    const idempotencyKey = randomUUID();
    // The first action is closed (DONE) so the open-action unique index
    // cannot fire; only the idempotency_key can reject the second insert.
    await insertAction(orderId, {
      status: ActionStatuses.DONE,
      idempotencyKey,
    });
    const err = await pgError(insertAction(orderId, { idempotencyKey }));
    expect(err.code).toBe(PG_UNIQUE_VIOLATION);
  });

  it("rejects an action with a status outside the allowed list ('paid')", async () => {
    const orderId = await insertOrder();
    // Invalid on purpose: 'paid' is an order status, not an action status.
    const err = await pgError(
      insertAction(orderId, { status: 'paid' as ActionStatus }),
    );
    expect(err.code).toBe(PG_CHECK_VIOLATION);
  });

  it("defaults a new action to 'proposed' with a generated idempotency_key", async () => {
    const orderId = await insertOrder();
    // Raw insert on purpose: status and idempotency_key are left to the column defaults.
    const { rows } = await pool.query<ActionDefaultsRow>(
      `INSERT INTO actions (order_id, type, params, reason)
       VALUES ($1, $2, '{}', $3)
       RETURNING status, idempotency_key`,
      [orderId, ActionTypes.RESYNC, TEST_ACTION_REASON],
    );
    expect(rows[0].status).toBe(ActionStatuses.PROPOSED);
    expect(rows[0].idempotency_key).toMatch(UUID_PATTERN);
  });
});
