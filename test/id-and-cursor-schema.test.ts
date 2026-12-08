import { describe, expect, it } from 'vitest';
import { INVALID_CURSOR_MESSAGE } from '../src/lib/constants.js';
import { encodeCursor } from '../src/lib/pagination.js';
import { cursorSchema } from '../src/lib/schemas/cursor.schema.js';
import { bigintIdSchema } from '../src/lib/schemas/id.schema.js';
import {
  BAD_ID_CURSOR_KEY,
  IMPOSSIBLE_DATE_CURSOR_KEY,
  INVALID_IDS,
  MISSING_DATE_CURSOR_KEY,
  NOT_AN_OBJECT_CURSOR,
  NOT_A_CURSOR,
  VALID_CURSOR_KEY,
  VALID_IDS,
  toRawCursor,
} from './support/id-and-cursor.constants.js';

describe('bigintIdSchema', () => {
  it.each(VALID_IDS)('accepts %s', (id) => {
    expect(bigintIdSchema.safeParse(id).success).toBe(true);
  });

  it.each(INVALID_IDS)('rejects %s', (id) => {
    expect(bigintIdSchema.safeParse(id).success).toBe(false);
  });
});

describe('cursorSchema', () => {
  it('decodes what encodeCursor made, microseconds intact', () => {
    const result = cursorSchema.safeParse(encodeCursor(VALID_CURSOR_KEY));

    expect(result.data).toEqual(VALID_CURSOR_KEY);
  });

  it.each([
    ['text that is not a cursor', NOT_A_CURSOR],
    ['JSON that is not an object', NOT_AN_OBJECT_CURSOR],
    ['a date that does not exist', toRawCursor(IMPOSSIBLE_DATE_CURSOR_KEY)],
    ['an invalid id', toRawCursor(BAD_ID_CURSOR_KEY)],
    ['a missing date', toRawCursor(MISSING_DATE_CURSOR_KEY)],
  ])('reports %s as an invalid cursor, without throwing', (_name, cursor) => {
    const result = cursorSchema.safeParse(cursor);

    expect(result.error?.issues.map((issue) => issue.message)).toEqual([
      INVALID_CURSOR_MESSAGE,
    ]);
  });

  it('rejects an empty cursor', () => {
    expect(cursorSchema.safeParse('').success).toBe(false);
  });
});
