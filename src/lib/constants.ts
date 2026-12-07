// Pagination
export const MIN_PAGE_SIZE = 1;
export const DEFAULT_PAGE_SIZE = 20;
export const MAX_PAGE_SIZE = 100;

// Error messages used by more than one place
export const INVALID_REQUEST_MESSAGE = 'Invalid request';
export const INVALID_CURSOR_MESSAGE = 'Invalid cursor';

// A bigserial id kept as a string: digits only, no leading zero, and at most
// 19 digits. The text of the largest bigint is kept apart so a larger value
// can be rejected before Postgres fails with a 500.
export const MAX_BIGINT_ID_TEXT = '9223372036854775807';
export const MAX_BIGINT_ID = BigInt(MAX_BIGINT_ID_TEXT);
export const ID_FORMAT = /^[1-9]\d{0,18}$/;
export const ID_FORMAT_MESSAGE = 'must be a positive integer';
export const ID_RANGE_MESSAGE = 'is out of range';

// Postgres `timestamptz::text` in ISO DateStyle, e.g. 2026-12-07 10:00:00.123456+00
export const TIMESTAMPTZ_TEXT =
  /^([1-9]\d{3})-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01]) ([01]\d|2[0-3]):[0-5]\d:[0-5]\d(\.\d{1,6})?([+-](0\d|1[0-5])(:[0-5]\d)?)?$/;

// Cursor wire format
export const MIN_CURSOR_LENGTH = 1;
export const CURSOR_ENCODING = 'base64url';
export const CURSOR_TEXT_ENCODING = 'utf8';
