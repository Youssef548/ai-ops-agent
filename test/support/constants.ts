// Postgres SQLSTATE codes (https://www.postgresql.org/docs/current/errcodes-appendix.html)
export const PG_CHECK_VIOLATION = '23514';
export const PG_UNIQUE_VIOLATION = '23505';

// Fixture defaults
export const TEST_STORE = 'test-store';
export const TEST_MARKETPLACE = 'test-market';
export const TEST_ACTION_REASON = 'test';
export const DEFAULT_CURRENCY = 'USD';
export const DEFAULT_TOTAL_CENTS = 1000;
export const DEFAULT_PAYMENT_AMOUNT_CENTS = 1000;
export const DEFAULT_REFUNDED_CENTS = 0;

// Prefixes that keep generated unique ids recognisable in the database
export const EXTERNAL_ID_PREFIX = 'test-';
export const CHARGE_ID_PREFIX = 'ch_';
export const SYNC_EVENT_ID_PREFIX = 'evt_';

// Values used by assertions
export const CURRENCY_LENGTH = 3;
export const UUID_PATTERN = /^[0-9a-f-]{36}$/;
export const QUOTED_VALUE_PATTERN = /'([^']*)'/g;

// Index probes (test/support/explain.ts users)
export const UNKNOWN_ORDER_ID = 1;
export const PAGE_SIZE = 20;
