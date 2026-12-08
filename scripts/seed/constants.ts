// Values of the seed script (scripts/seed/). The seed is deterministic: the
// same seed number gives the same rows.

// Order, charge and event ids end in the order index padded to this many digits.
export const ID_PAD_WIDTH = 4;
export const SEED_STORE = 'seed-store';
export const DEFAULT_SEED = 20260101;
export const DEFAULT_ORDER_COUNT = 500;
// Every FAILURE_EVERY-th order (10, 20, 30, ...) fails, so 500 orders give 50 failures.
export const FAILURE_EVERY = 10;

// Command-line flags of `pnpm seed`, and what each accepts.
export const SeedFlags = {
  COUNT: 'count',
  SEED: 'seed',
  FAIL_EVERY: 'fail-every',
  STORE: 'store',
} as const;
// Every flag takes a value; the schema turns the strings into numbers.
export const SEED_ARG_OPTIONS = {
  [SeedFlags.COUNT]: { type: 'string' },
  [SeedFlags.SEED]: { type: 'string' },
  [SeedFlags.FAIL_EVERY]: { type: 'string' },
  [SeedFlags.STORE]: { type: 'string' },
} as const;
export const MIN_ORDER_COUNT = 1;
// Ids are padded to ID_PAD_WIDTH digits (ORD-0001), so 9999 orders is the most that keeps them one width.
export const MAX_ORDER_COUNT = 10 ** ID_PAD_WIDTH - 1;
export const MIN_FAIL_EVERY = 1;
export const MAX_FAIL_EVERY = MAX_ORDER_COUNT;
export const MIN_SEED = 0;
// faker's generator takes an unsigned 32-bit seed.
export const MAX_SEED = 2 ** 32 - 1;
export const MAX_STORE_LENGTH = 64;
// faker treats this instant as "now", so dates do not depend on the run date.
export const SEED_REF_DATE = '2026-01-01T00:00:00.000Z';

export const FailureTypes = {
  RATE_LIMIT_AFTER_CHARGE: 'RATE_LIMIT_AFTER_CHARGE',
  DUPLICATE_WEBHOOK: 'DUPLICATE_WEBHOOK',
  SUPPLIER_OUT_OF_STOCK: 'SUPPLIER_OUT_OF_STOCK',
  EXPIRED_TOKEN: 'EXPIRED_TOKEN',
  CURRENCY_MISMATCH: 'CURRENCY_MISMATCH',
  PARTIAL_REFUND_ISSUED: 'PARTIAL_REFUND_ISSUED',
} as const;
export type FailureType = (typeof FailureTypes)[keyof typeof FailureTypes];

// The failure types rotate in the order FailureTypes declares them: the 1st
// failed order gets the first one.
export const FAILURE_TYPE_ORDER: FailureType[] = Object.values(FailureTypes);

// sync_events.error_code of each failure type.
export const FailureErrorCodes: Record<FailureType, string> = {
  [FailureTypes.RATE_LIMIT_AFTER_CHARGE]: 'HTTP_429',
  [FailureTypes.DUPLICATE_WEBHOOK]: 'DUPLICATE_WEBHOOK',
  [FailureTypes.SUPPLIER_OUT_OF_STOCK]: 'SUPPLIER_OUT_OF_STOCK',
  [FailureTypes.EXPIRED_TOKEN]: 'AUTH_TOKEN_EXPIRED',
  [FailureTypes.CURRENCY_MISMATCH]: 'CURRENCY_MISMATCH',
  [FailureTypes.PARTIAL_REFUND_ISSUED]: 'PARTIAL_REFUND_ISSUED',
};

// sync_events.error_message of each failure type.
export const FailureErrorMessages: Record<FailureType, string> = {
  [FailureTypes.RATE_LIMIT_AFTER_CHARGE]:
    'Marketplace rate limit hit after the customer was charged',
  [FailureTypes.DUPLICATE_WEBHOOK]:
    'The same webhook was delivered more than once',
  [FailureTypes.SUPPLIER_OUT_OF_STOCK]: 'Supplier has no stock for the item',
  [FailureTypes.EXPIRED_TOKEN]: 'Marketplace API token has expired',
  [FailureTypes.CURRENCY_MISMATCH]:
    'Payment currency differs from the order currency',
  [FailureTypes.PARTIAL_REFUND_ISSUED]:
    'A partial refund was issued before the sync finished',
};

export const SEED_MARKETPLACES = ['ebay', 'amazon', 'etsy', 'shopify'];
export const SEED_CURRENCIES = ['USD', 'EUR', 'GBP', 'CAD'];

// Identifiers: prefix, the store, and the 1-based order index, zero-padded
// (ORD-seed-store-0001).
export const ORDER_ID_PREFIX = 'ORD-';
export const CHARGE_ID_PREFIX = 'ch_';
export const EVENT_ID_PREFIX = 'evt_';
export const ID_PAD_CHAR = '0';

// Ranges of the generated values.
export const ORDER_WINDOW_DAYS = 90;
export const MIN_TOTAL_CENTS = 1000;
export const MAX_TOTAL_CENTS = 50000;
export const MIN_DELAY_SECONDS = 1;
export const MAX_DELAY_SECONDS = 600;
export const MIN_RETRY_AFTER_SECONDS = 1;
export const MAX_RETRY_AFTER_SECONDS = 120;
export const MIN_ATTEMPT = 1;
export const MAX_ATTEMPT = 5;
export const MIN_REQUESTED_QUANTITY = 1;
export const MAX_REQUESTED_QUANTITY = 10;
export const MIN_TOKEN_AGE_HOURS = 1;
export const MAX_TOKEN_AGE_HOURS = 72;
export const SKU_PREFIX = 'SKU-';
export const SKU_LENGTH = 8;
export const SKU_CASING = 'upper' as const;
// Smallest refund; the largest is one cent below the payment amount.
export const MIN_REFUND_CENTS = 1;

// Facts about failure payloads.
export const HTTP_STATUS_TOO_MANY_REQUESTS = 429;
export const HTTP_STATUS_UNAUTHORIZED = 401;
export const NO_STOCK_AVAILABLE = 0;
export const DUPLICATE_DELIVERY_COUNT = 2;
export const MILLIS_PER_SECOND = 1000;
export const SECONDS_PER_HOUR = 3600;
// Seconds between the first and the repeated delivery of a webhook.
export const DUPLICATE_DELIVERY_GAP_SECONDS = 2;

// Safety checks of the seed command.
export const PRODUCTION_NODE_ENV = 'production';
export const LOCAL_HOSTS = ['localhost', '127.0.0.1', '::1'];
// pg reads a host that starts with this as a Unix socket directory on this machine.
export const UNIX_SOCKET_PREFIX = '/';
// What every entry of LOCAL_HOSTS counts as when two database URLs are compared.
export const LOCAL_HOST_ALIAS = 'local';
export const DEFAULT_POSTGRES_PORT = '5432';
export const SEED_LOG_MESSAGE = 'seed finished';
export const SEED_FAILED_MESSAGE = 'seed failed';
export const REFUSE_PRODUCTION_MESSAGE =
  'Refusing to seed: NODE_ENV is production';
export const REFUSE_TEST_DATABASE_MESSAGE =
  'Refusing to seed: DATABASE_URL is the test database (TEST_DATABASE_URL)';
export const REFUSE_REMOTE_HOST_MESSAGE =
  'Refusing to seed: DATABASE_URL host is not localhost, 127.0.0.1 or ::1';
export const REFUSE_INVALID_URL_MESSAGE =
  'Refusing to seed: DATABASE_URL is not a valid URL';
