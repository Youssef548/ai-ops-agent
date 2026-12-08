import { PaymentStatuses } from '../../src/orders/constants.js';
import {
  DUPLICATE_DELIVERY_GAP_SECONDS,
  FailureTypes,
  HTTP_STATUS_TOO_MANY_REQUESTS,
  HTTP_STATUS_UNAUTHORIZED,
  MILLIS_PER_SECOND,
  NO_STOCK_AVAILABLE,
  SECONDS_PER_HOUR,
} from './constants.js';
import type { FailureType } from './constants.js';
import type {
  FailureScenario,
  OrderDraw,
  ScenarioPayment,
} from './interfaces/seed.interface.js';

const isoAfter = (from: Date, seconds: number): string =>
  new Date(from.getTime() + seconds * MILLIS_PER_SECOND).toISOString();

/** The logical time of the event, inside the payload: shortly after the order. */
export const occurredAt = (draw: OrderDraw): string =>
  isoAfter(draw.createdAt, draw.delaySeconds);

function chargedInFull(draw: OrderDraw): ScenarioPayment {
  return {
    currency: draw.currency,
    amountCents: draw.totalCents,
    refundedCents: 0,
    status: PaymentStatuses.SUCCEEDED,
  };
}

/** How each failure type shows up in the payment and in the event payload. */
export const failureScenarios: Record<
  FailureType,
  (draw: OrderDraw) => FailureScenario
> = {
  [FailureTypes.RATE_LIMIT_AFTER_CHARGE]: (draw) => ({
    payment: chargedInFull(draw),
    payloads: [
      {
        occurredAt: occurredAt(draw),
        httpStatus: HTTP_STATUS_TOO_MANY_REQUESTS,
        retryAfterSeconds: draw.retryAfterSeconds,
        attempt: draw.attempt,
      },
    ],
  }),
  [FailureTypes.DUPLICATE_WEBHOOK]: (draw) => {
    const first = occurredAt(draw);
    const second = isoAfter(
      draw.createdAt,
      draw.delaySeconds + DUPLICATE_DELIVERY_GAP_SECONDS,
    );
    return {
      payment: chargedInFull(draw),
      payloads: [
        { occurredAt: first, deliveries: [first, second] },
        { occurredAt: second, deliveries: [first, second] },
      ],
    };
  },
  [FailureTypes.SUPPLIER_OUT_OF_STOCK]: (draw) => ({
    payment: chargedInFull(draw),
    payloads: [
      {
        occurredAt: occurredAt(draw),
        sku: draw.sku,
        requested: draw.requestedQuantity,
        available: NO_STOCK_AVAILABLE,
      },
    ],
  }),
  [FailureTypes.EXPIRED_TOKEN]: (draw) => ({
    payment: chargedInFull(draw),
    payloads: [
      {
        occurredAt: occurredAt(draw),
        httpStatus: HTTP_STATUS_UNAUTHORIZED,
        tokenExpiredAt: isoAfter(
          draw.createdAt,
          draw.delaySeconds - draw.tokenAgeHours * SECONDS_PER_HOUR,
        ),
      },
    ],
  }),
  [FailureTypes.CURRENCY_MISMATCH]: (draw) => ({
    payment: { ...chargedInFull(draw), currency: draw.otherCurrency },
    payloads: [
      {
        occurredAt: occurredAt(draw),
        orderCurrency: draw.currency,
        paymentCurrency: draw.otherCurrency,
      },
    ],
  }),
  [FailureTypes.PARTIAL_REFUND_ISSUED]: (draw) => ({
    payment: {
      ...chargedInFull(draw),
      refundedCents: draw.refundedCents,
      status: PaymentStatuses.PARTIALLY_REFUNDED,
    },
    payloads: [
      {
        occurredAt: occurredAt(draw),
        refundedCents: draw.refundedCents,
        amountCents: draw.totalCents,
      },
    ],
  }),
};
