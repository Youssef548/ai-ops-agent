// Allowed values of actions.status and actions.type. The database CHECK constraints are the authority
// (migrations/*.sql); test/statuses-match-db.test.ts fails if these drift.

export const ActionStatuses = {
  PROPOSED: 'proposed',
  APPROVED: 'approved',
  REJECTED: 'rejected',
  EXECUTING: 'executing',
  DONE: 'done',
  FAILED: 'failed',
} as const;
export type ActionStatus = (typeof ActionStatuses)[keyof typeof ActionStatuses];

export const ActionTypes = {
  REFUND: 'refund',
  RESYNC: 'resync',
} as const;
export type ActionType = (typeof ActionTypes)[keyof typeof ActionTypes];

// Statuses that count as "open" in the partial unique index
// actions_one_open_per_order_type: one open action per (order, type).
export const OPEN_ACTION_STATUSES: readonly ActionStatus[] = [
  ActionStatuses.PROPOSED,
  ActionStatuses.APPROVED,
  ActionStatuses.EXECUTING,
];
