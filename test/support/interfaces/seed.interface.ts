import type {
  OrderRow,
  SyncEventRow,
} from '../../../src/orders/interfaces/orders-rows.interface.js';

// Rows the seed tests read back from the database.

export interface CountRow {
  n: number;
}

export interface ErrorCodeCountRow {
  error_code: string;
  n: number;
}

export type OrderSnapshotRow = Pick<
  OrderRow,
  'external_id' | 'total_cents' | 'currency' | 'status' | 'created_at'
>;

export type EventSnapshotRow = Pick<
  SyncEventRow,
  'external_event_id' | 'error_code' | 'payload'
>;

export interface NewestOrderRow {
  newest: Date;
}
