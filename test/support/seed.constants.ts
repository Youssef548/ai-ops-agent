import type { SafeTargetInput } from '../../scripts/seed/interfaces/seed.interface.js';

// Seed tests write to their own store, so they can clean up after themselves
// without touching rows other test files create.
export const SEED_TEST_STORE = 'seed-test';
export const SEED_TEST_CUSTOM_STORE = 'seed-test-custom';
export const SEED_TEST_SEED = 7;
export const SEED_TEST_OTHER_SEED = 8;
export const SEED_TEST_COUNT = 500;
export const SEED_TEST_TIMEOUT_MS = 30000;

// What SEED_TEST_COUNT orders hold: every 10th fails, the six types rotate.
export const EXPECTED_FAILED = 50;
export const EXPECTED_SYNCED = 450;
export const EXPECTED_DUPLICATE_DELIVERIES = 9;
export const EXPECTED_EVENT_DELIVERIES = 509;
export const EXPECTED_BY_FAILURE_TYPE = [9, 9, 8, 8, 8, 8];

// A custom failEvery: 100 orders, every 5th fails, so 20 fail and the six
// types rotate over them (4, 4, 3, 3, 3, 3).
export const CUSTOM_COUNT = 100;
export const CUSTOM_FAIL_EVERY = 5;
export const CUSTOM_EXPECTED_FAILED = 20;
export const CUSTOM_EXPECTED_BY_FAILURE_TYPE = [4, 4, 3, 3, 3, 3];

// Flags of the seed command, as parseArgs hands them over
export const FLAG_COUNT = '100';
export const FLAG_SEED = '42';
export const FLAG_FAIL_EVERY = '5';
export const FLAG_STORE = 'seed-small';
export const FLAG_STORE_PADDED = '  seed-small  ';
export const FLAG_PARSED_COUNT = 100;
export const FLAG_PARSED_SEED = 42;
export const FLAG_PARSED_FAIL_EVERY = 5;
export const ZERO_FLAG = '0';
export const BAD_COUNT_FLAGS = ['abc', '1.5', '', '0', '-1', '10000'];
export const BAD_FAIL_EVERY_FLAGS = BAD_COUNT_FLAGS;
export const BAD_SEED_FLAGS = ['abc', '1.5', '-1', '4294967296'];
export const MAX_COUNT_FLAG = '9999';
export const MAX_SEED_FLAG = '4294967295';
export const EMPTY_STORE_FLAG = '   ';
export const OVERLONG_STORE_FLAG = 'x'.repeat(65);

// Counts around the first failure
export const COUNT_WITHOUT_FAILURE = 9;
export const COUNT_WITH_ONE_FAILURE = 10;
export const FIRST_ORDER_ID = `ORD-${SEED_TEST_STORE}-0001`;
export const FIRST_FAILED_ORDER_ID = `ORD-${SEED_TEST_STORE}-0010`;
export const FIRST_ORDER_ID_FAILING_EVERY_FIFTH = `ORD-${SEED_TEST_STORE}-0005`;
export const DAYS_TO_MILLIS = 24 * 60 * 60 * 1000;

// Safe-target inputs
export const LOCAL_DATABASE_URL = 'postgres://app:app@localhost:5433/aiops';
export const LOOPBACK_DATABASE_URL = 'postgres://app:app@127.0.0.1:5433/aiops';
export const TEST_DATABASE_URL = 'postgres://app:app@localhost:5433/aiops_test';
export const LOOPBACK_TEST_DATABASE_URL =
  'postgres://app:app@127.0.0.1:5433/aiops_test';
export const IPV6_LOOPBACK_DATABASE_URL = 'postgres://app:app@[::1]:5433/aiops';
export const TEST_DATABASE_URL_WITH_OPTIONS = `${TEST_DATABASE_URL}?sslmode=disable`;
export const DEFAULT_PORT_TEST_DATABASE_URL =
  'postgres://app:app@localhost/aiops_test';
export const EXPLICIT_DEFAULT_PORT_TEST_DATABASE_URL =
  'postgres://app:app@localhost:5432/aiops_test';
export const OTHER_PORT_TEST_DATABASE_URL =
  'postgres://app:app@localhost:5434/aiops_test';
export const REMOTE_DATABASE_URL =
  'postgres://app:app@db.example.com:5432/aiops';
export const REMOTE_HOST_OVERRIDE_URL =
  'postgres://app:app@localhost:5433/aiops?host=db.example.com';
export const PORT_OVERRIDE_TEST_DATABASE_URL =
  'postgres://app:app@localhost:5432/aiops_test?port=5433';
export const UNIX_SOCKET_DATABASE_URL =
  'postgres://app:app@localhost/aiops?host=/var/run/postgresql';
export const NOT_A_URL = 'not a url';
export const SAFE_TARGET_INPUT: SafeTargetInput = {
  nodeEnv: 'development',
  databaseUrl: LOCAL_DATABASE_URL,
  testDatabaseUrl: TEST_DATABASE_URL,
};
