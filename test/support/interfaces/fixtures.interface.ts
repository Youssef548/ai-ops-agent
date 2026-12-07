import type {
  ActionStatus,
  ActionType,
  OrderStatus,
  PaymentStatus,
  SyncEventStatus,
} from '../../../src/lib/statuses.js';

export interface OrderFixtureOptions {
  currency?: string;
  status?: OrderStatus;
  totalCents?: number;
}

export interface PaymentFixtureOptions {
  amountCents?: number;
  refundedCents?: number;
  currency?: string;
  status?: PaymentStatus;
}

export interface SyncEventFixtureOptions {
  status?: SyncEventStatus;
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
