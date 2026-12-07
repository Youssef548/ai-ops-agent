import { randomUUID } from 'node:crypto';
import { SyncEventStatuses } from '../../src/sync-events/constants.js';
import type { SyncEventInput } from '../../src/sync-events/schemas/sync-event.schema.js';
import { SYNC_EVENT_ID_PREFIX, TEST_MARKETPLACE } from './constants.js';
import {
  RETRY_ATTEMPT,
  TIMEOUT_ERROR_CODE,
  TIMEOUT_ERROR_MESSAGE,
} from './ingest.constants.js';

/** A valid marketplace event for the order with `orderExternalId`, with a fresh externalEventId. */
export function newSyncEvent(
  orderExternalId: string,
  marketplace = TEST_MARKETPLACE,
): SyncEventInput {
  return {
    marketplace,
    externalEventId: `${SYNC_EVENT_ID_PREFIX}${randomUUID()}`,
    orderExternalId,
    status: SyncEventStatuses.FAILED,
    errorCode: TIMEOUT_ERROR_CODE,
    errorMessage: TIMEOUT_ERROR_MESSAGE,
    payload: { attempt: RETRY_ATTEMPT },
  };
}
