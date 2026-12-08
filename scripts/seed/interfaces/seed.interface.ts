import type {
  OrderStatus,
  PaymentStatus,
} from '../../../src/orders/constants.js';
import type { SyncEventInput } from '../../../src/sync-events/schemas/sync-event.schema.js';
import type { FailureType } from '../constants.js';

export interface SeedOptions {
  store: string;
  seed: number;
  count: number;
}

export interface SeedOrder {
  externalId: string;
  store: string;
  totalCents: number;
  currency: string;
  status: OrderStatus;
  createdAt: string;
  // null for an order that synced fine
  failureType: FailureType | null;
}

export interface SeedPayment {
  orderExternalId: string;
  providerChargeId: string;
  amountCents: number;
  currency: string;
  refundedCents: number;
  status: PaymentStatus;
  createdAt: string;
}

export interface SeedData {
  orders: SeedOrder[];
  payments: SeedPayment[];
  // A duplicated webhook appears more than once, with the same externalEventId.
  events: SyncEventInput[];
}

export type FailureCounts = Record<FailureType, number>;

export interface SeedReport {
  orders: number;
  failed: number;
  eventsInserted: number;
  duplicatesIgnored: number;
  byFailureType: FailureCounts;
}

/** Every random value of one order, drawn in a fixed order so a seed always gives the same rows. */
export interface OrderDraw {
  externalId: string;
  createdAt: Date;
  totalCents: number;
  currency: string;
  otherCurrency: string;
  marketplace: string;
  delaySeconds: number;
  retryAfterSeconds: number;
  attempt: number;
  sku: string;
  requestedQuantity: number;
  tokenAgeHours: number;
  refundedCents: number;
}

/** The part of a payment a failure scenario decides. */
export type ScenarioPayment = Pick<
  SeedPayment,
  'currency' | 'amountCents' | 'refundedCents' | 'status'
>;

/** What one failure type changes: the payment, and one payload per delivery of the event. */
export interface FailureScenario {
  payment: ScenarioPayment;
  payloads: Record<string, unknown>[];
}

export interface SafeTargetInput {
  nodeEnv: string;
  databaseUrl: string;
  testDatabaseUrl: string | undefined;
}
