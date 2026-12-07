// Allowed values of orders.status and payments.status. The database CHECK constraints are the authority
// (migrations/*.sql); test/statuses-match-db.test.ts fails if these drift.

export const OrderStatuses = {
  PENDING: 'pending',
  PAID: 'paid',
  SYNCED: 'synced',
  FAILED: 'failed',
  CANCELLED: 'cancelled',
  REFUNDED: 'refunded',
} as const;
export type OrderStatus = (typeof OrderStatuses)[keyof typeof OrderStatuses];

export const PaymentStatuses = {
  PENDING: 'pending',
  SUCCEEDED: 'succeeded',
  FAILED: 'failed',
  PARTIALLY_REFUNDED: 'partially_refunded',
  REFUNDED: 'refunded',
} as const;
export type PaymentStatus =
  (typeof PaymentStatuses)[keyof typeof PaymentStatuses];

export const ORDER_NOT_FOUND_MESSAGE = 'Order not found';
