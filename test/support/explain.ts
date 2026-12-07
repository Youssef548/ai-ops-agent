import { pool } from '../../src/lib/db.js';
import type { ExplainRow, PlanNode } from './interfaces/explain.interface.js';

function indexNames(node: PlanNode): string[] {
  const own = node['Index Name'] ? [node['Index Name']] : [];
  return own.concat((node.Plans ?? []).flatMap(indexNames));
}

// Runs EXPLAIN with sequential scans disabled, so the planner picks an index
// whenever one can serve the query. The transaction is always rolled back.
export async function explainIndexes(sql: string): Promise<string[]> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('SET LOCAL enable_seqscan = off');
    const { rows } = await client.query<ExplainRow>(
      `EXPLAIN (FORMAT JSON) ${sql}`,
    );
    return indexNames(rows[0]['QUERY PLAN'][0].Plan);
  } finally {
    await client.query('ROLLBACK');
    client.release();
  }
}
