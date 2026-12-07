import { z } from 'zod';
import {
  ESCAPED_NUL_IN_JSON,
  NUL_CHARACTER,
  NUL_JSON_MESSAGE,
  NUL_TEXT_MESSAGE,
} from './constants.js';

/** A string Postgres can store: no NUL character. Chain `.min()` / `.max()` on it. */
export const nulFreeText = z
  .string()
  .refine((value) => !value.includes(NUL_CHARACTER), NUL_TEXT_MESSAGE);

/** A JSON object Postgres can store as jsonb: no NUL in any key or string value. */
export const nulFreeJsonRecord = z
  .record(z.string(), z.unknown())
  .refine(
    (value) => !ESCAPED_NUL_IN_JSON.test(JSON.stringify(value)),
    NUL_JSON_MESSAGE,
  );
