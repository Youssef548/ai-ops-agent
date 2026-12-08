import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  FAILURE_TYPE_ORDER,
  FailureErrorCodes,
  FailureTypes,
  SEED_REF_DATE,
} from '../scripts/seed/constants.js';
import type { SeedReport } from '../scripts/seed/interfaces/seed.interface.js';
import { deleteStore } from '../scripts/seed/seed.repository.js';
import { runSeed } from '../scripts/seed/seed.js';
import { closePool, pool } from '../src/lib/db.js';
import { OrderStatuses, PaymentStatuses } from '../src/orders/constants.js';
import type {
  CountRow,
  ErrorCodeCountRow,
  EventSnapshotRow,
  NewestOrderRow,
  OrderSnapshotRow,
} from './support/interfaces/seed.interface.js';
import {
  CUSTOM_COUNT,
  CUSTOM_EXPECTED_BY_FAILURE_TYPE,
  CUSTOM_EXPECTED_FAILED,
  CUSTOM_FAIL_EVERY,
  EXPECTED_BY_FAILURE_TYPE,
  EXPECTED_DUPLICATE_DELIVERIES,
  EXPECTED_FAILED,
  EXPECTED_SYNCED,
  SEED_TEST_COUNT,
  SEED_TEST_CUSTOM_STORE,
  SEED_TEST_SEED,
  SEED_TEST_STORE,
  SEED_TEST_TIMEOUT_MS,
} from './support/seed.constants.js';

const seedOptions = {
  store: SEED_TEST_STORE,
  seed: SEED_TEST_SEED,
  count: SEED_TEST_COUNT,
};

async function removeSeededStores(): Promise<void> {
  await deleteStore(SEED_TEST_STORE);
  await deleteStore(SEED_TEST_CUSTOM_STORE);
}

async function count(
  sql: string,
  store: string = SEED_TEST_STORE,
): Promise<number> {
  const { rows } = await pool.query<CountRow>(sql, [store]);
  return rows[0].n;
}

async function snapshot(): Promise<[OrderSnapshotRow[], EventSnapshotRow[]]> {
  const orders = await pool.query<OrderSnapshotRow>(
    `SELECT external_id, total_cents, currency, status, created_at
     FROM orders WHERE store = $1 ORDER BY external_id`,
    [SEED_TEST_STORE],
  );
  const events = await pool.query<EventSnapshotRow>(
    `SELECT e.external_event_id, e.error_code, e.payload
     FROM sync_events e JOIN orders o ON o.id = e.order_id
     WHERE o.store = $1 ORDER BY e.external_event_id`,
    [SEED_TEST_STORE],
  );
  return [orders.rows, events.rows];
}

let report: SeedReport;

beforeAll(async () => {
  await removeSeededStores();
  report = await runSeed(seedOptions);
}, SEED_TEST_TIMEOUT_MS);

afterAll(async () => {
  await removeSeededStores();
  await closePool();
});

describe('runSeed', () => {
  it('reports what it wrote', () => {
    expect(report).toEqual({
      orders: SEED_TEST_COUNT,
      failed: EXPECTED_FAILED,
      eventsInserted: SEED_TEST_COUNT,
      duplicatesIgnored: EXPECTED_DUPLICATE_DELIVERIES,
      byFailureType: Object.fromEntries(
        FAILURE_TYPE_ORDER.map((type, i) => [
          type,
          EXPECTED_BY_FAILURE_TYPE[i],
        ]),
      ),
    });
  });

  it('stores the orders, failed ones with status failed', async () => {
    expect(
      await count('SELECT count(*)::int AS n FROM orders WHERE store = $1'),
    ).toBe(SEED_TEST_COUNT);
    expect(
      await count(
        `SELECT count(*)::int AS n FROM orders WHERE store = $1 AND status = '${OrderStatuses.FAILED}'`,
      ),
    ).toBe(EXPECTED_FAILED);
    expect(
      await count(
        `SELECT count(*)::int AS n FROM orders WHERE store = $1 AND status = '${OrderStatuses.SYNCED}'`,
      ),
    ).toBe(EXPECTED_SYNCED);
  });

  it('stores each failure type under its error code (9, 9, 8, 8, 8, 8)', async () => {
    const { rows } = await pool.query<ErrorCodeCountRow>(
      `SELECT e.error_code, count(*)::int AS n
       FROM sync_events e JOIN orders o ON o.id = e.order_id
       WHERE o.store = $1 AND e.error_code IS NOT NULL
       GROUP BY e.error_code`,
      [SEED_TEST_STORE],
    );
    const stored = Object.fromEntries(rows.map((r) => [r.error_code, r.n]));
    const expected = Object.fromEntries(
      FAILURE_TYPE_ORDER.map((type, i) => [
        FailureErrorCodes[type],
        EXPECTED_BY_FAILURE_TYPE[i],
      ]),
    );
    expect(stored).toEqual(expected);
  });

  it('stores a payment currency that differs from the order for each currency mismatch', async () => {
    expect(
      await count(
        `SELECT count(*)::int AS n FROM payments p JOIN orders o ON o.id = p.order_id
         WHERE o.store = $1 AND p.currency <> o.currency`,
      ),
    ).toBe(report.byFailureType[FailureTypes.CURRENCY_MISMATCH]);
  });

  it('stores a partial refund between 0 and the amount for each partial refund', async () => {
    expect(
      await count(
        `SELECT count(*)::int AS n FROM payments p JOIN orders o ON o.id = p.order_id
         WHERE o.store = $1 AND p.status = '${PaymentStatuses.PARTIALLY_REFUNDED}'
           AND p.refunded_cents > 0 AND p.refunded_cents < p.amount_cents`,
      ),
    ).toBe(report.byFailureType[FailureTypes.PARTIAL_REFUND_ISSUED]);
  });

  it('stores no event twice, and ignores one delivery per duplicate webhook', async () => {
    expect(
      await count(
        `SELECT count(*)::int AS n FROM (
           SELECT e.external_event_id FROM sync_events e JOIN orders o ON o.id = e.order_id
           WHERE o.store = $1 GROUP BY e.marketplace, e.external_event_id HAVING count(*) > 1
         ) AS repeated`,
      ),
    ).toBe(0);
    expect(report.duplicatesIgnored).toBe(
      report.byFailureType[FailureTypes.DUPLICATE_WEBHOOK],
    );
  });

  it('dates every order before the fixtures other tests place in the future', async () => {
    const { rows } = await pool.query<NewestOrderRow>(
      'SELECT max(created_at) AS newest FROM orders WHERE store = $1',
      [SEED_TEST_STORE],
    );
    expect(rows[0].newest.getTime()).toBeLessThanOrEqual(
      new Date(SEED_REF_DATE).getTime(),
    );
  });

  it(
    'writes the same rows when it runs again',
    async () => {
      const before = await snapshot();

      const second = await runSeed(seedOptions);

      expect(second).toEqual(report);
      expect(await snapshot()).toEqual(before);
      expect(before[0]).toHaveLength(SEED_TEST_COUNT);
    },
    SEED_TEST_TIMEOUT_MS,
  );
});

describe('runSeed with a custom failEvery', () => {
  it(
    'fails every failEvery-th order, reports and stores that many, and fits next to another seeded store',
    async () => {
      const custom = await runSeed({
        store: SEED_TEST_CUSTOM_STORE,
        seed: SEED_TEST_SEED,
        count: CUSTOM_COUNT,
        failEvery: CUSTOM_FAIL_EVERY,
      });

      expect(custom.orders).toBe(CUSTOM_COUNT);
      expect(custom.failed).toBe(CUSTOM_EXPECTED_FAILED);
      expect(Object.values(custom.byFailureType)).toEqual(
        CUSTOM_EXPECTED_BY_FAILURE_TYPE,
      );
      expect(
        await count(
          'SELECT count(*)::int AS n FROM orders WHERE store = $1',
          SEED_TEST_CUSTOM_STORE,
        ),
      ).toBe(CUSTOM_COUNT);
      expect(
        await count(
          `SELECT count(*)::int AS n FROM orders WHERE store = $1 AND status = '${OrderStatuses.FAILED}'`,
          SEED_TEST_CUSTOM_STORE,
        ),
      ).toBe(CUSTOM_EXPECTED_FAILED);
    },
    SEED_TEST_TIMEOUT_MS,
  );
});
