import { randomUUID } from 'node:crypto';
import { afterAll, describe, expect, it } from 'vitest';
import { NotFoundError } from '../src/lib/errors.js';
import { closePool, pool } from '../src/lib/db.js';
import { SyncEventStatuses } from '../src/sync-events/constants.js';
import { ingestEvent } from '../src/sync-events/service.js';
import {
  CONCURRENT_ROUNDS,
  MARKET_A,
  MARKET_B,
  MISSING_ORDER_ID_PREFIX,
  RETRY_ATTEMPT,
  TIMEOUT_ERROR_CODE,
  TIMEOUT_ERROR_MESSAGE,
} from './support/ingest.constants.js';
import { EXTERNAL_ID_PREFIX, TEST_MARKETPLACE } from './support/constants.js';
import { insertOrder } from './support/fixtures.js';
import { newSyncEvent } from './support/sync-event.fixtures.js';

const newOrderExternalId = () => `${EXTERNAL_ID_PREFIX}${randomUUID()}`;

// Creates an order and returns the externalId events refer to it by.
async function createOrder(): Promise<string> {
  const externalId = newOrderExternalId();
  await insertOrder({ externalId });
  return externalId;
}

afterAll(async () => {
  await closePool();
});

async function countEvents(
  marketplace: string,
  externalEventId: string,
): Promise<number> {
  const { rows } = await pool.query<{ n: string }>(
    `SELECT count(*) AS n FROM sync_events
     WHERE marketplace = $1 AND external_event_id = $2`,
    [marketplace, externalEventId],
  );
  return Number(rows[0].n);
}

describe('ingestEvent', () => {
  it('stores a new event and returns its id', async () => {
    const orderExternalId = await createOrder();
    const event = newSyncEvent(orderExternalId);

    const result = await ingestEvent(event);

    expect(result.inserted).toBe(true);
    if (!result.inserted) throw new Error('unreachable');
    const { rows } = await pool.query(
      'SELECT * FROM sync_events WHERE id = $1',
      [result.id],
    );
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      marketplace: TEST_MARKETPLACE,
      external_event_id: event.externalEventId,
      status: SyncEventStatuses.FAILED,
      error_code: TIMEOUT_ERROR_CODE,
      error_message: TIMEOUT_ERROR_MESSAGE,
      payload: { attempt: RETRY_ATTEMPT },
    });
  });

  it('returns inserted: false for the same event sent again', async () => {
    const event = newSyncEvent(await createOrder());

    const first = await ingestEvent(event);
    const second = await ingestEvent(event);

    expect(first.inserted).toBe(true);
    expect(second).toEqual({ inserted: false });
    expect(await countEvents(event.marketplace, event.externalEventId)).toBe(1);
  });

  it('treats the same externalEventId on another marketplace as new', async () => {
    const orderExternalId = await createOrder();
    const event = newSyncEvent(orderExternalId, MARKET_A);

    const a = await ingestEvent(event);
    const b = await ingestEvent({ ...event, marketplace: MARKET_B });

    expect(a.inserted).toBe(true);
    expect(b.inserted).toBe(true);
  });

  it('stores exactly one row when the same event arrives concurrently', async () => {
    const orderExternalId = await createOrder();

    for (let round = 0; round < CONCURRENT_ROUNDS; round++) {
      const event = newSyncEvent(orderExternalId);
      const results = await Promise.all([
        ingestEvent(event),
        ingestEvent(event),
      ]);

      expect(results.filter((r) => r.inserted)).toHaveLength(1);
      expect(results.filter((r) => !r.inserted)).toHaveLength(1);
      expect(await countEvents(event.marketplace, event.externalEventId)).toBe(
        1,
      );
    }
  });

  it('rejects an unknown order with NotFoundError and stores nothing', async () => {
    const event = newSyncEvent(`${MISSING_ORDER_ID_PREFIX}${randomUUID()}`);

    const err = await ingestEvent(event).catch((e: unknown) => e);

    expect(err).toBeInstanceOf(NotFoundError);
    expect(await countEvents(event.marketplace, event.externalEventId)).toBe(0);
  });
});
