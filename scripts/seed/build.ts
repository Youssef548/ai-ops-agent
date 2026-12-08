import { faker } from '@faker-js/faker/locale/en';
import { OrderStatuses, PaymentStatuses } from '../../src/orders/constants.js';
import { SyncEventStatuses } from '../../src/sync-events/constants.js';
import {
  CHARGE_ID_PREFIX,
  EVENT_ID_PREFIX,
  FAILURE_EVERY,
  FAILURE_TYPE_ORDER,
  FailureErrorCodes,
  FailureErrorMessages,
  ID_PAD_CHAR,
  ID_PAD_WIDTH,
  MAX_ATTEMPT,
  MAX_DELAY_SECONDS,
  MAX_REQUESTED_QUANTITY,
  MAX_RETRY_AFTER_SECONDS,
  MAX_TOKEN_AGE_HOURS,
  MAX_TOTAL_CENTS,
  MIN_ATTEMPT,
  MIN_DELAY_SECONDS,
  MIN_REFUND_CENTS,
  MIN_REQUESTED_QUANTITY,
  MIN_RETRY_AFTER_SECONDS,
  MIN_TOKEN_AGE_HOURS,
  MIN_TOTAL_CENTS,
  ORDER_ID_PREFIX,
  ORDER_WINDOW_DAYS,
  SEED_CURRENCIES,
  SEED_MARKETPLACES,
  SEED_REF_DATE,
  SKU_CASING,
  SKU_LENGTH,
  SKU_PREFIX,
} from './constants.js';
import type { SyncEventInput } from '../../src/sync-events/schemas/sync-event.schema.js';
import type { FailureType } from './constants.js';
import { failureScenarios, occurredAt } from './failure-scenarios.js';
import type {
  OrderDraw,
  SeedData,
  SeedOptions,
  SeedOrder,
  SeedPayment,
} from './interfaces/seed.interface.js';

const paddedIndex = (index: number): string =>
  String(index).padStart(ID_PAD_WIDTH, ID_PAD_CHAR);

/** Every FAILURE_EVERY-th order fails; the types rotate in FAILURE_TYPE_ORDER. */
export function failureTypeAt(index: number): FailureType | null {
  if (index % FAILURE_EVERY !== 0) return null;
  const failureNumber = index / FAILURE_EVERY - 1;
  return FAILURE_TYPE_ORDER[failureNumber % FAILURE_TYPE_ORDER.length];
}

// Draws every random value of one order. The calls and their order never
// depend on the order's outcome, so a seed always gives the same rows.
function drawOrder(index: number): OrderDraw {
  const id = paddedIndex(index);
  const createdAt = faker.date.recent({ days: ORDER_WINDOW_DAYS });
  const totalCents = faker.number.int({
    min: MIN_TOTAL_CENTS,
    max: MAX_TOTAL_CENTS,
  });
  const currencyIndex = faker.number.int({ max: SEED_CURRENCIES.length - 1 });
  // A step of 1 to length-1 always lands on a different currency.
  const currencyStep = faker.number.int({
    min: 1,
    max: SEED_CURRENCIES.length - 1,
  });
  return {
    externalId: `${ORDER_ID_PREFIX}${id}`,
    createdAt,
    totalCents,
    currency: SEED_CURRENCIES[currencyIndex],
    otherCurrency:
      SEED_CURRENCIES[(currencyIndex + currencyStep) % SEED_CURRENCIES.length],
    marketplace: faker.helpers.arrayElement(SEED_MARKETPLACES),
    delaySeconds: faker.number.int({
      min: MIN_DELAY_SECONDS,
      max: MAX_DELAY_SECONDS,
    }),
    retryAfterSeconds: faker.number.int({
      min: MIN_RETRY_AFTER_SECONDS,
      max: MAX_RETRY_AFTER_SECONDS,
    }),
    attempt: faker.number.int({ min: MIN_ATTEMPT, max: MAX_ATTEMPT }),
    sku: `${SKU_PREFIX}${faker.string.alphanumeric({ length: SKU_LENGTH, casing: SKU_CASING })}`,
    requestedQuantity: faker.number.int({
      min: MIN_REQUESTED_QUANTITY,
      max: MAX_REQUESTED_QUANTITY,
    }),
    tokenAgeHours: faker.number.int({
      min: MIN_TOKEN_AGE_HOURS,
      max: MAX_TOKEN_AGE_HOURS,
    }),
    refundedCents: faker.number.int({
      min: MIN_REFUND_CENTS,
      max: totalCents - 1,
    }),
  };
}

function buildOrder(
  draw: OrderDraw,
  store: string,
  failureType: FailureType | null,
): SeedOrder {
  return {
    externalId: draw.externalId,
    store,
    totalCents: draw.totalCents,
    currency: draw.currency,
    status: failureType === null ? OrderStatuses.SYNCED : OrderStatuses.FAILED,
    createdAt: draw.createdAt.toISOString(),
    failureType,
  };
}

function buildPayment(
  draw: OrderDraw,
  index: number,
  failureType: FailureType | null,
): SeedPayment {
  const base = {
    orderExternalId: draw.externalId,
    providerChargeId: `${CHARGE_ID_PREFIX}${paddedIndex(index)}`,
    createdAt: draw.createdAt.toISOString(),
  };
  if (failureType === null) {
    return {
      ...base,
      amountCents: draw.totalCents,
      currency: draw.currency,
      refundedCents: 0,
      status: PaymentStatuses.SUCCEEDED,
    };
  }
  const { payment } = failureScenarios[failureType](draw);
  return {
    ...base,
    amountCents: payment.amountCents,
    currency: payment.currency,
    refundedCents: payment.refundedCents,
    status: payment.status,
  };
}

function buildEvents(
  draw: OrderDraw,
  index: number,
  failureType: FailureType | null,
): SyncEventInput[] {
  const base = {
    orderExternalId: draw.externalId,
    marketplace: draw.marketplace,
    externalEventId: `${EVENT_ID_PREFIX}${paddedIndex(index)}`,
  };
  if (failureType === null) {
    return [
      {
        ...base,
        status: SyncEventStatuses.SUCCEEDED,
        payload: { occurredAt: occurredAt(draw) },
      },
    ];
  }
  return failureScenarios[failureType](draw).payloads.map((payload) => ({
    ...base,
    status: SyncEventStatuses.FAILED,
    errorCode: FailureErrorCodes[failureType],
    errorMessage: FailureErrorMessages[failureType],
    payload,
  }));
}

/** Builds the orders, payments and events of a store. Pure: nothing touches the database. */
export function buildSeedData(options: SeedOptions): SeedData {
  faker.seed(options.seed);
  faker.setDefaultRefDate(SEED_REF_DATE);

  const data: SeedData = { orders: [], payments: [], events: [] };
  for (let index = 1; index <= options.count; index++) {
    const draw = drawOrder(index);
    const failureType = failureTypeAt(index);
    data.orders.push(buildOrder(draw, options.store, failureType));
    data.payments.push(buildPayment(draw, index, failureType));
    data.events.push(...buildEvents(draw, index, failureType));
  }
  return data;
}
