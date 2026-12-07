import { afterAll, describe, expect, it } from 'vitest';
import { closePool, pool } from '../src/lib/db.js';

afterAll(async () => {
  await closePool();
});

interface PlanNode {
  'Node Type': string;
  'Index Name'?: string;
  Plans?: PlanNode[];
}

function indexNames(node: PlanNode): string[] {
  const own = node['Index Name'] ? [node['Index Name']] : [];
  return own.concat((node.Plans ?? []).flatMap(indexNames));
}

// Runs EXPLAIN with sequential scans disabled, so the planner picks an index
// whenever one can serve the query. The transaction is always rolled back.
async function explainIndexes(sql: string): Promise<string[]> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('SET LOCAL enable_seqscan = off');
    const { rows } = await client.query<{ 'QUERY PLAN': { Plan: PlanNode }[] }>(
      `EXPLAIN (FORMAT JSON) ${sql}`,
    );
    return indexNames(rows[0]['QUERY PLAN'][0].Plan);
  } finally {
    await client.query('ROLLBACK');
    client.release();
  }
}

describe('indexes are usable by the planned queries', () => {
  it('serves an order timeline from sync_events_order_created_idx', async () => {
    const names = await explainIndexes(
      'SELECT * FROM sync_events WHERE order_id = 1 ORDER BY created_at DESC',
    );
    expect(names).toContain('sync_events_order_created_idx');
  });

  it("serves the failed-orders list from orders_failed_created_idx (literal 'failed')", async () => {
    const names = await explainIndexes(
      "SELECT * FROM orders WHERE status = 'failed' ORDER BY created_at DESC LIMIT 20",
    );
    expect(names).toContain('orders_failed_created_idx');
  });
});
