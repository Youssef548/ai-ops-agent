export interface Order {
  id: string;
  external_id: string;
  store: string;
  total_cents: number;
  currency: string;
  status: string;
  created_at: string;
}

export interface Payment {
  id: string;
  provider_charge_id: string;
  amount_cents: number;
  currency: string;
  refunded_cents: number;
  status: string;
  created_at: string;
}

export interface SyncEvent {
  id: string;
  marketplace: string;
  external_event_id: string;
  status: string;
  error_code: string | null;
  error_message: string | null;
  payload: unknown;
  created_at: string;
}

export type OrderWithPayments = Order & { payments: Payment[] };
