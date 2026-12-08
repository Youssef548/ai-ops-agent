import type { SyncEventStatus } from '../constants.js';

export interface NewSyncEventRow {
  orderId: string;
  marketplace: string;
  externalEventId: string;
  status: SyncEventStatus;
  errorCode: string | null;
  errorMessage: string | null;
  payload: Record<string, unknown>;
}

interface InsertedEvent {
  inserted: true;
  id: string;
}

interface DuplicateEvent {
  inserted: false;
}

export type IngestResult = InsertedEvent | DuplicateEvent;
