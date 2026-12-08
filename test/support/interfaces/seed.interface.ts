// Rows the seed tests read back from the database.

export interface CountRow {
  n: number;
}

export interface ErrorCodeCountRow {
  error_code: string;
  n: number;
}

export interface OrderSnapshotRow {
  external_id: string;
  total_cents: string;
  currency: string;
  status: string;
  created_at: Date;
}

export interface EventSnapshotRow {
  external_event_id: string;
  error_code: string | null;
  payload: Record<string, unknown>;
}

export interface NewestOrderRow {
  newest: Date;
}
