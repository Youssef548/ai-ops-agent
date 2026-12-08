import { CURSOR_ENCODING } from './constants.js';
import type {
  CursorKey,
  KeyedRow,
  Page,
} from './interfaces/pagination.interface.js';

export function encodeCursor(key: CursorKey): string {
  return Buffer.from(JSON.stringify({ c: key.createdAt, i: key.id })).toString(
    CURSOR_ENCODING,
  );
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
