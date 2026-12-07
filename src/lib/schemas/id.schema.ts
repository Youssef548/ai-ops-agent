import { z } from 'zod';
import {
  ID_FORMAT,
  ID_FORMAT_MESSAGE,
  ID_RANGE_MESSAGE,
  MAX_BIGINT_ID,
} from '../constants.js';

/** A bigserial id kept as a string: digits only, and within Postgres' bigint range. */
export const bigintIdSchema = z
  .string()
  .regex(ID_FORMAT, ID_FORMAT_MESSAGE)
  // zod runs every check, so guard BigInt() against non-numeric input.
  .refine(
    (value) => !ID_FORMAT.test(value) || BigInt(value) <= MAX_BIGINT_ID,
    ID_RANGE_MESSAGE,
  );
