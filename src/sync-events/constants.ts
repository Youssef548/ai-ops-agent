// Allowed values of sync_events.status. The database CHECK constraints are the authority
// (migrations/*.sql); test/statuses-match-db.test.ts fails if these drift.

export const SyncEventStatuses = {
  SUCCEEDED: 'succeeded',
  FAILED: 'failed',
  RETRYING: 'retrying',
} as const;
export type SyncEventStatus =
  (typeof SyncEventStatuses)[keyof typeof SyncEventStatuses];

// Limits of the sync_events text columns' input, enforced at the ingest boundary.
export const MIN_TEXT_LENGTH = 1;
export const MARKETPLACE_MAX_LENGTH = 50;
export const EXTERNAL_EVENT_ID_MAX_LENGTH = 200;
export const ERROR_CODE_MAX_LENGTH = 100;
export const ERROR_MESSAGE_MAX_LENGTH = 2000;

export const ORDER_NOT_FOUND_PREFIX = 'Order not found: ';
