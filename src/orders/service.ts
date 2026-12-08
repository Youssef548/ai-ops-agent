import { NotFoundError } from '../lib/errors.js';
import type {
  Page,
  PageOptions,
} from '../lib/interfaces/pagination.interface.js';
import { toPage } from '../lib/pagination.js';
import { ORDER_NOT_FOUND_MESSAGE } from './constants.js';
import type {
  Order,
  OrderWithPayments,
  SyncEvent,
} from './interfaces/orders.interface.js';
import type {
  CreatedOrder,
  NewOrder,
  NewPayment,
} from './interfaces/orders-write.interface.js';
import * as repo from './repo.js';

export type {
  Order,
  OrderWithPayments,
  Payment,
  SyncEvent,
} from './interfaces/orders.interface.js';
export type {
  CreatedOrder,
  NewOrder,
  NewPayment,
} from './interfaces/orders-write.interface.js';
export type {
  Page,
  PageOptions,
} from '../lib/interfaces/pagination.interface.js';

/** `id` is the internal bigserial id, kept as a string. */
export async function getOrder(id: string): Promise<OrderWithPayments> {
  const order = await repo.findOrder(id);
  if (!order) throw new NotFoundError(ORDER_NOT_FOUND_MESSAGE);
  const payments = await repo.listPayments(id);
  return { ...order, payments };
}

/** Sync events of an order, newest first. An order without events gives an empty page. */
export async function listOrderEvents(
  id: string,
  { limit, after }: PageOptions,
): Promise<Page<SyncEvent>> {
  if (!(await repo.orderExists(id)))
    throw new NotFoundError(ORDER_NOT_FOUND_MESSAGE);
  return toPage(await repo.listOrderEvents(id, limit + 1, after), limit);
}

/** Orders with status `OrderStatuses.FAILED`, newest first. */
export async function listFailedOrders({
  limit,
  after,
}: PageOptions): Promise<Page<Order>> {
  return toPage(await repo.listFailedOrders(limit + 1, after), limit);
}

/** Stores an order with its payments in one transaction; returns their ids. */
export async function createOrder(input: NewOrder): Promise<CreatedOrder> {
  const { payments, ...order } = input;
  return repo.insertOrderWithPayments(order, payments);
}

/** Adds a payment to an existing order; returns the payment id. */
export async function addPayment(
  orderId: string,
  input: NewPayment,
): Promise<string> {
  return repo.insertPayment(orderId, input);
}
