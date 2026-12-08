// Values of the orders write tests (createOrder, addPayment).

export const PG_FOREIGN_KEY_VIOLATION = '23503';
export const REFUND_LE_AMOUNT_CONSTRAINT = 'payments_refund_le_amount';

// ids are bigserial values; pg returns them as strings of digits
export const BIGINT_ID_PATTERN = /^\d+$/;

// The database clock may be a few milliseconds off this machine's (it runs in a container).
export const DATABASE_CLOCK_TOLERANCE_MS = 60000;

export const EARLIER_PAYMENT_CREATED_AT = '2026-02-01T00:00:00.000Z';
export const LATER_PAYMENT_CREATED_AT = '2026-02-02T00:00:00.000Z';
export const ORDER_CREATED_AT = '2026-02-01T00:00:00.000Z';
export const PAYMENT_COUNT = 2;
export const ORDER_TOTAL_CENTS = 3000;
export const FIRST_PAYMENT_AMOUNT_CENTS = 1000;
export const SECOND_PAYMENT_AMOUNT_CENTS = 2000;
export const PARTIAL_REFUND_CENTS = 400;
export const REFUND_ABOVE_AMOUNT_CENTS = 2001;
export const UNKNOWN_ORDER_ID = '9223372036854775807';
