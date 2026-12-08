// Shapes the orders API tests read from response bodies.
export interface StatusItem {
  status: string;
}

export interface PaymentItem {
  id: string;
  amount_cents: number;
  refunded_cents: number;
  currency: string;
  status: string;
}
