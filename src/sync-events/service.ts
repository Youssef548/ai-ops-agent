import { z } from 'zod';
import { HttpError, NotFoundError } from '../lib/errors.js';
import { HttpStatuses } from '../lib/http-status.js';
import {
  ERROR_CODE_MAX_LENGTH,
  ERROR_MESSAGE_MAX_LENGTH,
  EXTERNAL_EVENT_ID_MAX_LENGTH,
  MARKETPLACE_MAX_LENGTH,
  MIN_TEXT_LENGTH,
  SyncEventStatuses,
} from './constants.js';
import type { IngestResult } from './interfaces/sync-events.interface.js';
import { findOrderIdByExternalId, insertEventIfNew } from './repo.js';

export const syncEventInput = z.object({
  marketplace: z.string().min(MIN_TEXT_LENGTH).max(MARKETPLACE_MAX_LENGTH),
  externalEventId: z
    .string()
    .min(MIN_TEXT_LENGTH)
    .max(EXTERNAL_EVENT_ID_MAX_LENGTH),
  orderExternalId: z.string().min(MIN_TEXT_LENGTH),
  status: z.enum(SyncEventStatuses),
  errorCode: z.string().max(ERROR_CODE_MAX_LENGTH).optional(),
  errorMessage: z.string().max(ERROR_MESSAGE_MAX_LENGTH).optional(),
  payload: z.record(z.string(), z.unknown()).default({}),
});

export type SyncEventInput = z.input<typeof syncEventInput>;

export type { IngestResult };

/**
 * Stores a marketplace event once; a repeated (marketplace, externalEventId)
 * returns { inserted: false } and writes nothing.
 */
export async function ingestEvent(input: unknown): Promise<IngestResult> {
  const parsed = syncEventInput.safeParse(input);
  if (!parsed.success) {
    throw new HttpError(
      HttpStatuses.BAD_REQUEST,
      z.prettifyError(parsed.error),
    );
  }
  const event = parsed.data;

  const orderId = await findOrderIdByExternalId(event.orderExternalId);
  if (orderId === null) {
    throw new NotFoundError(`Order not found: ${event.orderExternalId}`);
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
