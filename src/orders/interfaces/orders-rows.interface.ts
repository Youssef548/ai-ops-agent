export interface OrderRow {
  id: string;
  external_id: string;
  store: string;
  total_cents: string;
  currency: string;
  status: string;
  created_at: Date;
  created_at_text: string;
}

export interface PaymentRow {
  id: string;
  provider_charge_id: string;
  amount_cents: string;
  currency: string;
  refunded_cents: string;
  status: string;
  created_at: Date;
}

export interface SyncEventRow {
  id: string;
  marketplace: string;
  external_event_id: string;
  status: string;
  error_code: string | null;
  error_message: string | null;
  payload: unknown;
  created_at: Date;
  created_at_text: string;
}
