import { createOrder } from '../../src/orders/service.js';
import { syncEventInput } from '../../src/sync-events/schemas/sync-event.schema.js';
import { ingestEvent } from '../../src/sync-events/service.js';
import { buildSeedData } from './build.js';
import { FAILURE_TYPE_ORDER } from './constants.js';
import type {
  FailureCounts,
  SeedData,
  SeedOptions,
  SeedReport,
} from './interfaces/seed.interface.js';
import { deleteStore } from './seed.repository.js';

function countByFailureType(data: SeedData): FailureCounts {
  const counts = Object.fromEntries(
    FAILURE_TYPE_ORDER.map((type) => [type, 0]),
  ) as FailureCounts;
  for (const order of data.orders) {
    if (order.failureType !== null) counts[order.failureType]++;
  }
  return counts;
}

/**
 * Seeds one store through the app's own write paths: every order with its
 * payments through `createOrder`, every event through `ingestEvent`, so a
 * repeated webhook is stored once. Events are parsed here, at the edge of
 * the script. The store is emptied first, so a run that stops half way is
 * repaired by running again.
 */
export async function runSeed(options: SeedOptions): Promise<SeedReport> {
  const data = buildSeedData(options);
  await deleteStore(options.store);

  for (const order of data.orders) {
    await createOrder(order);
  }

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
