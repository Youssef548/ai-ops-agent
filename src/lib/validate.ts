import { z } from 'zod';
import {
  ID_FORMAT,
  ID_FORMAT_MESSAGE,
  ID_RANGE_MESSAGE,
  INVALID_REQUEST_MESSAGE,
  MAX_BIGINT_ID,
} from './constants.js';
import { HttpError } from './errors.js';
import { HttpStatuses } from './http-status.js';
import type { ValidationIssue } from './interfaces/validate.interface.js';

/** A 400 that can carry the field-level problems found in the input. */
export class BadRequestError extends HttpError {
  readonly issues: ValidationIssue[];

  constructor(message: string, issues: ValidationIssue[] = []) {
    super(HttpStatuses.BAD_REQUEST, message);
    this.name = 'BadRequestError';
    this.issues = issues;
  }
}

export const bigintIdSchema = z
  .string()
  .regex(ID_FORMAT, ID_FORMAT_MESSAGE)
  // zod runs every check, so guard BigInt() against non-numeric input.
  .refine(
    (value) => !ID_FORMAT.test(value) || BigInt(value) <= MAX_BIGINT_ID,
    ID_RANGE_MESSAGE,
  );

/** Parses `value` with `schema`; on failure throws a 400 listing every issue. */
export function parseOr400<S extends z.ZodType>(
  schema: S,
  value: unknown,
): z.output<S> {
  const result = schema.safeParse(value);
  if (result.success) return result.data;
  throw new BadRequestError(
    INVALID_REQUEST_MESSAGE,
    result.error.issues.map((issue) => ({
      path: issue.path.join('.'),
      message: issue.message,
    })),
  );
}
