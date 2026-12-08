import { z } from 'zod';
import {
  nulFreeJsonRecord,
  nulFreeText,
} from '../../lib/schemas/text.schema.js';
import {
  ERROR_CODE_MAX_LENGTH,
  ERROR_MESSAGE_MAX_LENGTH,
  EXTERNAL_EVENT_ID_MAX_LENGTH,
  MARKETPLACE_MAX_LENGTH,
  MIN_TEXT_LENGTH,
  SyncEventStatuses,
} from '../constants.js';

/** A marketplace event as the ingest boundary accepts it. */
export const syncEventInput = z.object({
  marketplace: nulFreeText.min(MIN_TEXT_LENGTH).max(MARKETPLACE_MAX_LENGTH),
  externalEventId: nulFreeText
    .min(MIN_TEXT_LENGTH)
    .max(EXTERNAL_EVENT_ID_MAX_LENGTH),
  orderExternalId: nulFreeText.min(MIN_TEXT_LENGTH),
  status: z.enum(SyncEventStatuses),
  errorCode: nulFreeText.max(ERROR_CODE_MAX_LENGTH).optional(),
  errorMessage: nulFreeText.max(ERROR_MESSAGE_MAX_LENGTH).optional(),
  payload: nulFreeJsonRecord.default({}),
});

export type SyncEventInput = z.infer<typeof syncEventInput>;
