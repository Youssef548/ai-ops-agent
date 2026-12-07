import { CURSOR_ENCODING } from '../../src/lib/constants.js';

// A position a real page could end on; microseconds are kept.
export const VALID_CURSOR_KEY = {
  createdAt: '2026-01-01 00:00:00.000123+00',
  id: '5',
};

// Well-formed cursor contents that must still be rejected.
export const IMPOSSIBLE_DATE_CURSOR_KEY = {
  c: '2026-02-31 00:00:00+00',
  i: '1',
};
export const BAD_ID_CURSOR_KEY = { c: '2026-01-01 00:00:00+00', i: '0' };
export const MISSING_DATE_CURSOR_KEY = { i: '1' };

/** The base64url text of `value` as JSON, the way a cursor is made, without checking its shape. */
export const toRawCursor = (value: unknown): string =>
  Buffer.from(JSON.stringify(value)).toString(CURSOR_ENCODING);

export const NOT_A_CURSOR = 'garbage';
export const NOT_AN_OBJECT_CURSOR = toRawCursor(null);

export const VALID_IDS = ['1', '42', '9223372036854775807'];
export const INVALID_IDS = [
  'abc',
  '0',
  '01',
  '99999999999999999999',
  '9223372036854775808',
];
