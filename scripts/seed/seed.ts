import { ingestEvent } from '../../src/sync-events/service.js';
import { syncEventInput } from '../../src/sync-events/schemas/sync-event.schema.js';
import { buildSeedData } from './build.js';
import { FAILURE_TYPE_ORDER } from './constants.js';
import type {
  FailureCounts,
  SeedData,
  SeedOptions,
  SeedReport,
} from './interfaces/seed.interface.js';
import {
  deleteStore,
  insertOrders,
  insertPayments,
  withTransaction,
} from './seed.repository.js';

function countByFailureType(data: SeedData): FailureCounts {
  const counts = Object.fromEntries(
    FAILURE_TYPE_ORDER.map((type) => [type, 0]),
  ) as FailureCounts;
  for (const order of data.orders) {
    if (order.failureType !== null) counts[order.failureType]++;
  }
  return counts;
}

// Replaces the store's orders and payments in one transaction, so a failed
// run leaves the previous seed in place.
async function replaceOrdersAndPayments(
  options: SeedOptions,
  data: SeedData,
): Promise<void> {
  await withTransaction(async (client) => {
    await deleteStore(client, options.store);
    await insertOrders(client, data.orders);
    await insertPayments(client, data.payments);
  });
}

/**
 * Seeds one store: orders and payments in one transaction, then every event
 * through `ingestEvent`, so a repeated webhook is stored once. Events are
 * parsed here, at the edge of the script.
 */
export async function runSeed(options: SeedOptions): Promise<SeedReport> {
  const data = buildSeedData(options);
  await replaceOrdersAndPayments(options, data);

  let eventsInserted = 0;
  let duplicatesIgnored = 0;
  for (const raw of data.events) {
    const result = await ingestEvent(syncEventInput.parse(raw));
    if (result.inserted) eventsInserted++;
    else duplicatesIgnored++;
  }

  const byFailureType = countByFailureType(data);
  return {
    orders: data.orders.length,
    failed: Object.values(byFailureType).reduce((sum, n) => sum + n, 0),
    eventsInserted,
    duplicatesIgnored,
    byFailureType,
  };
}
