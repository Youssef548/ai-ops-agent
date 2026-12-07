import type {
  ActionStatus,
  ActionType,
  OrderStatus,
  PaymentStatus,
  SyncEventStatus,
} from '../../../src/lib/statuses.js';

export interface OrderFixtureOptions {
  externalId?: string;
  store?: string;
  createdAt?: string;
  currency?: string;
  status?: OrderStatus;
  totalCents?: number;
}

export interface PaymentFixtureOptions {
  createdAt?: string;
  amountCents?: number;
  refundedCents?: number;
  currency?: string;
  status?: PaymentStatus;
}

export interface SyncEventFixtureOptions {
  status?: SyncEventStatus;
  marketplace?: string;
  externalEventId?: string;
  errorCode?: string;
  errorMessage?: string;
  payload?: Record<string, unknown>;
  createdAt?: string;
}

export interface ActionFixtureOptions {
  type?: ActionType;
  status?: ActionStatus;
  idempotencyKey?: string;
}

// Row shapes the tests read back; pg returns bigint columns as strings.
export interface IdRow {
  id: string;
}

export interface CurrencyLengthRow {
  currency: string;
  len: number;
}

export interface PaymentRow {
  currency: string;
  refunded_cents: string;
}

export interface ActionDefaultsRow {
  status: string;
  idempotency_key: string;
}
