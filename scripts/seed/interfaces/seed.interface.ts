import type { NewOrder, NewPayment } from '../../../src/orders/service.js';
import type { SyncEventInput } from '../../../src/sync-events/schemas/sync-event.schema.js';
import type { FailureType } from '../constants.js';

export interface SeedOptions {
  store: string;
  seed: number;
  count: number;
  // Every failEvery-th order fails; FAILURE_EVERY when left out.
  failEvery?: number;
}

/** An order as the app stores it, plus what the seed knows about how it fails. */
export interface SeedOrder extends NewOrder {
  // null for an order that synced fine
  failureType: FailureType | null;
}

export interface SeedData {
  orders: SeedOrder[];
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
  NewPayment,
  'currency' | 'amountCents' | 'refundedCents' | 'status'
>;

/** What one failure type changes: the payment, and one payload per delivery of the event. */
export interface FailureScenario {
  payment: ScenarioPayment;
  payloads: Record<string, unknown>[];
}

/** Which database a connection URL names: two URLs with the same target are the same database. */
export interface DatabaseTarget {
  host: string;
  port: string;
  name: string;
}

export interface SafeTargetInput {
  nodeEnv: string;
  databaseUrl: string;
  testDatabaseUrl: string | undefined;
}
