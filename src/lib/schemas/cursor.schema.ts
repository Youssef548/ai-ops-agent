import { z } from 'zod';
import {
  CURSOR_ENCODING,
  CURSOR_TEXT_ENCODING,
  INVALID_CURSOR_MESSAGE,
  MIN_CURSOR_LENGTH,
  TIMESTAMPTZ_TEXT,
} from '../constants.js';
import type {
  CursorKey,
  DecodedCursor,
} from '../interfaces/pagination.interface.js';
import { bigintIdSchema } from './id.schema.js';

function isRealDate(text: string): boolean {
  const match = TIMESTAMPTZ_TEXT.exec(text);
  if (!match) return false;
  const [year, month, day] = [
    Number(match[1]),
    Number(match[2]),
    Number(match[3]),
  ];
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

/** The position inside a cursor, or null when the text is not one `encodeCursor` made. */
function decode(cursor: string): CursorKey | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(
      Buffer.from(cursor, CURSOR_ENCODING).toString(CURSOR_TEXT_ENCODING),
    );
  } catch {
    return null;
  }
  if (typeof parsed !== 'object' || parsed === null) return null;
  const { c, i } = parsed as DecodedCursor;
  if (typeof c !== 'string' || !isRealDate(c)) return null;
  if (!bigintIdSchema.safeParse(i).success) return null;
  return { createdAt: c, id: i as string };
}

/** An opaque cursor from a previous page's `next_cursor`, decoded to its position. */
export const cursorSchema = z
  .string()
  .min(MIN_CURSOR_LENGTH)
  .transform((cursor, ctx): CursorKey => {
    // A transform reports a problem as an issue; it never throws.
    const key = decode(cursor);
    if (key === null) {
      ctx.issues.push({
        code: 'custom',
        message: INVALID_CURSOR_MESSAGE,
        input: cursor,
      });
      return z.NEVER;
    }
    return key;
  });
