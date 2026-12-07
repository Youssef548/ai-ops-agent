import { NotFoundError } from '../lib/errors.js';
import { ORDER_NOT_FOUND_PREFIX } from './constants.js';
import type { IngestResult } from './interfaces/sync-events.interface.js';
import { findOrderIdByExternalId, insertEventIfNew } from './repo.js';
import type { SyncEventInput } from './schemas/sync-event.schema.js';

export type { IngestResult };

/**
 * Stores a marketplace event once; a repeated (marketplace, externalEventId)
 * returns { inserted: false } and writes nothing. The caller parses its input
 * with `syncEventInput` first; an unknown order throws `NotFoundError`.
 */
export async function ingestEvent(
  event: SyncEventInput,
): Promise<IngestResult> {
  const orderId = await findOrderIdByExternalId(event.orderExternalId);
  if (orderId === null) {
    throw new NotFoundError(
      `${ORDER_NOT_FOUND_PREFIX}${event.orderExternalId}`,
    );
  }

  const id = await insertEventIfNew({
    orderId,
    marketplace: event.marketplace,
    externalEventId: event.externalEventId,
    status: event.status,
    errorCode: event.errorCode ?? null,
    errorMessage: event.errorMessage ?? null,
    payload: event.payload,
  });
  return id === null ? { inserted: false } : { inserted: true, id };
}
