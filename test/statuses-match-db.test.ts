import { afterAll, describe, expect, it } from 'vitest';
import { closePool, pool } from '../src/lib/db.js';
import {
  ActionStatuses,
  ActionTypes,
  OPEN_ACTION_STATUSES,
} from '../src/actions/constants.js';
import { AuditActors } from '../src/audit/constants.js';
import { OrderStatuses, PaymentStatuses } from '../src/orders/constants.js';
import { SyncEventStatuses } from '../src/sync-events/constants.js';
import { QUOTED_VALUE_PATTERN } from './support/constants.js';
import type {
  ConstraintDefRow,
  EnumColumnCase,
  IndexDefRow,
} from './support/interfaces/enum-drift.interface.js';

afterAll(async () => {
  await closePool();
});

const OPEN_ACTION_INDEX = 'actions_one_open_per_order_type';

const ENUM_COLUMNS: EnumColumnCase[] = [
  {
    table: 'orders',
    column: 'status',
    values: Object.values(OrderStatuses),
  },
  {
    table: 'payments',
    column: 'status',
    values: Object.values(PaymentStatuses),
  },
  {
    table: 'sync_events',
    column: 'status',
    values: Object.values(SyncEventStatuses),
  },
  {
    table: 'actions',
    column: 'status',
    values: Object.values(ActionStatuses),
  },
  { table: 'actions', column: 'type', values: Object.values(ActionTypes) },
  {
    table: 'audit_log',
    column: 'actor',
    values: Object.values(AuditActors),
  },
];

function quotedValues(sql: string): string[] {
  return [...sql.matchAll(QUOTED_VALUE_PATTERN)].map((match) => match[1]);
}

// The generated or named CHECK that restricts one column to a list of values,
// found by its definition so M0's unnamed inline checks need no hard-coded name.
async function checkDefinition(table: string, column: string): Promise<string> {
  const { rows } = await pool.query<ConstraintDefRow>(
    `SELECT pg_get_constraintdef(oid) AS def
     FROM pg_constraint
     WHERE conrelid = $1::regclass AND contype = 'c'
       AND pg_get_constraintdef(oid) LIKE $2`,
    [table, `CHECK ((${column} = ANY (ARRAY[%`],
  );
  expect(rows).toHaveLength(1);
  return rows[0].def;
}

describe('status enums match the database CHECK constraints', () => {
  it.each(ENUM_COLUMNS)(
    '$table.$column has exactly the values of its const object',
    async ({ table, column, values }) => {
      const def = await checkDefinition(table, column);
      expect(quotedValues(def).sort()).toEqual([...values].sort());
    },
  );

  it('OPEN_ACTION_STATUSES equals the predicate of the open-action unique index', async () => {
    const { rows } = await pool.query<IndexDefRow>(
      'SELECT indexdef FROM pg_indexes WHERE indexname = $1',
      [OPEN_ACTION_INDEX],
    );
    expect(rows).toHaveLength(1);
    const predicate = rows[0].indexdef.split(' WHERE ')[1];
    expect(quotedValues(predicate).sort()).toEqual(
      [...OPEN_ACTION_STATUSES].sort(),
    );
  });
});
