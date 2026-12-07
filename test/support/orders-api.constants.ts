import type { SyncEventFixtureOptions } from './interfaces/fixtures.interface.js';
import { SyncEventStatuses } from '../../src/sync-events/constants.js';

// Fixtures are tagged with their own store so they can be removed before and
// after the run without touching rows other test files create.
export const ORDERS_API_STORE = 'orders-api-test';

export const ORDERS_PATH = '/orders';
export const FAILED_PATH = `${ORDERS_PATH}/failed`;

// A bigint id no row has
export const UNKNOWN_BIGINT_ID = '9223372036854775807';
export const INVALID_IDS = [
  'abc',
  '0',
  '01',
  '99999999999999999999',
  '9223372036854775808',
];
export const BAD_ID = 'abc';
export const ID_PARAM_PATH = 'id';

// Query strings every list endpoint must reject
export const PAGE_QUERY_ERRORS = ['limit=0', 'limit=101', 'cursor=garbage'];
export const FAILED_QUERY_ERRORS = [...PAGE_QUERY_ERRORS, 'limit=abc'];

export const PAGE_SIZE_TWO = 2;
export const PAGE_SIZE_ONE = 1;
export const EXPECTED_PAGE_SIZES = [2, 2, 1];

// Order and payment fixtures (GET /orders/:id)
export const ORDER_TOTAL_CENTS = 2500;
export const ORDER_CREATED_AT = '2026-01-01T00:00:00Z';
export const ORDER_CREATED_AT_ISO = '2026-01-01T00:00:00.000Z';
export const FIRST_PAYMENT_CREATED_AT = '2026-01-01T12:00:00Z';
export const FIRST_PAYMENT_AMOUNT_CENTS = 1500;
export const SECOND_PAYMENT_CREATED_AT = '2026-01-02T00:00:00Z';
export const SECOND_PAYMENT_AMOUNT_CENTS = 1000;
export const SECOND_PAYMENT_REFUNDED_CENTS = 250;

// Failed orders sort newest first across the whole table, so the fixtures sit
// far in the future where no other test file's rows are.
export const FAILED_OLDEST_CREATED_AT = '2100-01-01T00:00:00Z';
export const FAILED_MIDDLE_CREATED_AT = '2100-01-02T00:00:00Z';
export const FAILED_NEWEST_CREATED_AT = '2100-01-03T00:00:00Z';
export const NOT_FAILED_CREATED_AT = '2100-01-04T00:00:00Z';
export const SAME_TIME_CREATED_AT = '2200-01-01T00:00:00Z';

// Sync events. Insert order differs from time order; e3 and e4 share a time,
// and e1 and e5 carry microseconds.
export const EVENT_MARKETPLACE = 'ebay';
export const EVENT_ERROR_CODE = 'E1';
export const EVENT_ERROR_MESSAGE = 'boom';
export const EVENT_PAYLOAD = { a: 1 };
export const FAILED_EVENT: SyncEventFixtureOptions = {
  status: SyncEventStatuses.FAILED,
  marketplace: EVENT_MARKETPLACE,
  errorCode: EVENT_ERROR_CODE,
  errorMessage: EVENT_ERROR_MESSAGE,
  payload: EVENT_PAYLOAD,
};
export const OLD_EVENT_CREATED_AT = '2026-01-01T00:00:00Z';
export const RECENT_EVENT_CREATED_AT = '2026-01-02T00:00:00Z';
export const EVENT_1_CREATED_AT = '2026-01-01T00:00:01.000001Z';
export const EVENT_2_CREATED_AT = '2026-01-01T00:00:02Z';
export const EVENT_3_CREATED_AT = '2026-01-01T00:00:03Z';
export const EVENT_4_CREATED_AT = EVENT_3_CREATED_AT;
export const EVENT_5_CREATED_AT = '2026-01-01T00:00:05.123456Z';
// Same millisecond, different microseconds: a ms-truncated cursor would break this.
export const LOW_MICROS_CREATED_AT = '2026-01-01T00:00:00.000100Z';
export const HIGH_MICROS_CREATED_AT = '2026-01-01T00:00:00.000900Z';

// A well-formed cursor whose date does not exist
export const IMPOSSIBLE_DATE_CURSOR_KEY = {
  c: '2026-02-31 00:00:00+00',
  i: '1',
};
