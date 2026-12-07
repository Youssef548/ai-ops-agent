import {
  CURSOR_ENCODING,
  CURSOR_TEXT_ENCODING,
  INVALID_CURSOR_MESSAGE,
  TIMESTAMPTZ_TEXT,
} from './constants.js';
import type {
  CursorKey,
  DecodedCursor,
  KeyedRow,
  Page,
} from './interfaces/pagination.interface.js';
import { BadRequestError, bigintIdSchema } from './validate.js';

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

export function encodeCursor(key: CursorKey): string {
  return Buffer.from(JSON.stringify({ c: key.createdAt, i: key.id })).toString(
    CURSOR_ENCODING,
  );
}

export function decodeCursor(cursor: string): CursorKey {
  const invalid = new BadRequestError(INVALID_CURSOR_MESSAGE);
  let parsed: unknown;
  try {
    parsed = JSON.parse(
      Buffer.from(cursor, CURSOR_ENCODING).toString(CURSOR_TEXT_ENCODING),
    );
  } catch {
    throw invalid;
  }
  if (typeof parsed !== 'object' || parsed === null) throw invalid;
  const { c, i } = parsed as DecodedCursor;
  if (typeof c !== 'string' || !isRealDate(c)) throw invalid;
  if (!bigintIdSchema.safeParse(i).success) throw invalid;
  return { createdAt: c, id: i as string };
}

/**
 * Turns the `limit + 1` rows a keyset query fetched into a page: the extra
 * row only tells whether a next page exists.
 */
export function toPage<T>(rows: KeyedRow<T>[], limit: number): Page<T> {
  const kept = rows.slice(0, limit);
  const last = kept[kept.length - 1];
  return {
    items: kept.map((row) => row.item),
    next_cursor: rows.length > limit && last ? encodeCursor(last.key) : null,
  };
}
