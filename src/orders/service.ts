import { NotFoundError } from '../lib/errors.js';
import type {
  Page,
  PageOptions,
} from '../lib/interfaces/pagination.interface.js';
import { decodeCursor, toPage } from '../lib/pagination.js';
import { ORDER_NOT_FOUND_MESSAGE } from './constants.js';
import type {
  Order,
  OrderWithPayments,
  SyncEvent,
} from './interfaces/orders.interface.js';
import * as repo from './repo.js';

export type {
  Order,
  OrderWithPayments,
  Payment,
  SyncEvent,
} from './interfaces/orders.interface.js';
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
  { limit, cursor }: PageOptions,
): Promise<Page<SyncEvent>> {
  const after = cursor ? decodeCursor(cursor) : null;
  if (!(await repo.orderExists(id)))
    throw new NotFoundError(ORDER_NOT_FOUND_MESSAGE);
  return toPage(await repo.listOrderEvents(id, limit + 1, after), limit);
}

/** Orders with status `OrderStatuses.FAILED`, newest first. */
export async function listFailedOrders({
  limit,
  cursor,
}: PageOptions): Promise<Page<Order>> {
  const after = cursor ? decodeCursor(cursor) : null;
  return toPage(await repo.listFailedOrders(limit + 1, after), limit);
}
