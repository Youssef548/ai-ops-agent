import { z } from 'zod';
import {
  DEFAULT_PAGE_SIZE,
  MAX_PAGE_SIZE,
  MIN_PAGE_SIZE,
} from '../../lib/constants.js';
import { cursorSchema } from '../../lib/schemas/cursor.schema.js';
import { bigintIdSchema } from '../../lib/schemas/id.schema.js';

/** Path parameters of the routes that address one order. */
export const orderIdParams = z.object({ id: bigintIdSchema });
export type OrderIdParams = z.infer<typeof orderIdParams>;

/** Query string of the list routes, as the `limit` and decoded `after` key a service takes. */
export const listOrdersQuery = z
  .object({
    limit: z.coerce
      .number()
      .int()
      .min(MIN_PAGE_SIZE)
      .max(MAX_PAGE_SIZE)
      .default(DEFAULT_PAGE_SIZE),
    cursor: cursorSchema.optional(),
  })
  .transform(({ limit, cursor }) => ({ limit, after: cursor ?? null }));
export type ListOrdersQuery = z.infer<typeof listOrdersQuery>;
