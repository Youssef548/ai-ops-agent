import { afterAll, describe, expect, it } from 'vitest';
import { closePool } from '../src/lib/db.js';
import { OrderStatuses } from '../src/orders/constants.js';
import { PAGE_SIZE, UNKNOWN_ORDER_ID } from './support/constants.js';
import { explainIndexes } from './support/explain.js';

afterAll(async () => {
  await closePool();
});

describe('indexes are usable by the planned queries', () => {
  it('serves an order timeline from sync_events_order_created_idx', async () => {
    const names = await explainIndexes(
      `SELECT * FROM sync_events WHERE order_id = ${UNKNOWN_ORDER_ID} ORDER BY created_at DESC`,
    );
    expect(names).toContain('sync_events_order_created_idx');
  });

  it("serves the failed-orders list from orders_failed_created_idx (literal 'failed')", async () => {
    // The partial index matches only a literal status in the WHERE clause, not a bound parameter.
    const names = await explainIndexes(
      `SELECT * FROM orders WHERE status = '${OrderStatuses.FAILED}' ORDER BY created_at DESC LIMIT ${PAGE_SIZE}`,
    );
    expect(names).toContain('orders_failed_created_idx');
  });
});
