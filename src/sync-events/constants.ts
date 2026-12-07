// Allowed values of sync_events.status. The database CHECK constraints are the authority
// (migrations/*.sql); test/statuses-match-db.test.ts fails if these drift.

export const SyncEventStatuses = {
  SUCCEEDED: 'succeeded',
  FAILED: 'failed',
  RETRYING: 'retrying',
} as const;
export type SyncEventStatus =
  (typeof SyncEventStatuses)[keyof typeof SyncEventStatuses];
