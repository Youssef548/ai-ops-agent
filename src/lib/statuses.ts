// Allowed values of the CHECK-constrained text columns. The database is the
// authority (migrations/*.sql); test/statuses-match-db.test.ts fails when
// these sets drift from the CHECK definitions.

export const OrderStatuses = {
  PENDING: 'pending',
  PAID: 'paid',
  SYNCED: 'synced',
  FAILED: 'failed',
  CANCELLED: 'cancelled',
  REFUNDED: 'refunded',
} as const;
export type OrderStatus = (typeof OrderStatuses)[keyof typeof OrderStatuses];

export const PaymentStatuses = {
  PENDING: 'pending',
  SUCCEEDED: 'succeeded',
  FAILED: 'failed',
  PARTIALLY_REFUNDED: 'partially_refunded',
  REFUNDED: 'refunded',
} as const;
export type PaymentStatus =
  (typeof PaymentStatuses)[keyof typeof PaymentStatuses];

export const SyncEventStatuses = {
  SUCCEEDED: 'succeeded',
  FAILED: 'failed',
  RETRYING: 'retrying',
} as const;
export type SyncEventStatus =
  (typeof SyncEventStatuses)[keyof typeof SyncEventStatuses];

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

export const AuditActors = {
  AGENT: 'agent',
  USER: 'user',
  SYSTEM: 'system',
} as const;
export type AuditActor = (typeof AuditActors)[keyof typeof AuditActors];

// Statuses that count as "open" in the partial unique index
// actions_one_open_per_order_type: one open action per (order, type).
export const OPEN_ACTION_STATUSES: readonly ActionStatus[] = [
  ActionStatuses.PROPOSED,
  ActionStatuses.APPROVED,
  ActionStatuses.EXECUTING,
];
