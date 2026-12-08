/** One page of a keyset-paginated list. */
export interface Page<T> {
  items: T[];
  next_cursor: string | null;
}

/**
 * Position of the last row of a page. `createdAt` is the Postgres text form
 * of the timestamptz (microsecond precision): a JS Date would cut it to
 * milliseconds and skip or repeat rows.
 */
export interface CursorKey {
  createdAt: string;
  id: string;
}

/** What a cursor holds once decoded, before it is checked: `c` is createdAt, `i` the id. */
export interface DecodedCursor {
  c?: unknown;
  i?: unknown;
}

/** A row plus the keyset position the next page continues from. */
export interface KeyedRow<T> {
  item: T;
  key: CursorKey;
}

/** Options of a keyset-paginated list; the caller has already decoded the cursor. */
export interface PageOptions {
  limit: number;
  /** Position of the last row of the previous page, or null for the first page. */
  after: CursorKey | null;
}
