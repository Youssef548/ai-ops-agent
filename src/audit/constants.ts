// Allowed values of audit_log.actor. The database CHECK constraints are the authority
// (migrations/*.sql); test/statuses-match-db.test.ts fails if these drift.

export const AuditActors = {
  AGENT: 'agent',
  USER: 'user',
  SYSTEM: 'system',
} as const;
export type AuditActor = (typeof AuditActors)[keyof typeof AuditActors];
