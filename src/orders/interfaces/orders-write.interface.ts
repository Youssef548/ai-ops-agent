import type { OrderStatus, PaymentStatus } from '../constants.js';

export interface NewPayment {
  providerChargeId: string;
  amountCents: number;
  currency: string;
  refundedCents: number;
  status: PaymentStatus;
  // ISO timestamp; the database sets the time of the insert when it is left out
  createdAt?: string;
}

/** The columns of an order, without its payments. */
export interface NewOrderFields {
  externalId: string;
  store: string;
  totalCents: number;
  currency: string;
  status: OrderStatus;
  // ISO timestamp; the database sets the time of the insert when it is left out
  createdAt?: string;
}

export interface NewOrder extends NewOrderFields {
  payments: NewPayment[];
}

/** Ids come back as strings: pg returns bigint columns as strings. */
export interface CreatedOrder {
  id: string;
  paymentIds: string[];
}
