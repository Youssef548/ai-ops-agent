import { describe, expect, it } from 'vitest';
import {
  REFUSE_INVALID_URL_MESSAGE,
  REFUSE_PRODUCTION_MESSAGE,
  REFUSE_REMOTE_HOST_MESSAGE,
  REFUSE_TEST_DATABASE_MESSAGE,
} from '../scripts/seed/constants.js';
import { assertSafeTarget } from '../scripts/seed/safe-target.js';
import {
  LOOPBACK_DATABASE_URL,
  NOT_A_URL,
  REMOTE_DATABASE_URL,
  SAFE_TARGET_INPUT,
  TEST_DATABASE_URL,
} from './support/seed.constants.js';

describe('assertSafeTarget', () => {
  it('allows a local development database', () => {
    expect(() => assertSafeTarget(SAFE_TARGET_INPUT)).not.toThrow();
  });

  it('allows 127.0.0.1', () => {
    expect(() =>
      assertSafeTarget({
        ...SAFE_TARGET_INPUT,
        databaseUrl: LOOPBACK_DATABASE_URL,
      }),
    ).not.toThrow();
  });

  it('allows a missing TEST_DATABASE_URL', () => {
    expect(() =>
      assertSafeTarget({ ...SAFE_TARGET_INPUT, testDatabaseUrl: undefined }),
    ).not.toThrow();
  });

  it('refuses NODE_ENV production', () => {
    expect(() =>
      assertSafeTarget({ ...SAFE_TARGET_INPUT, nodeEnv: 'production' }),
    ).toThrow(REFUSE_PRODUCTION_MESSAGE);
  });

  it('refuses the test database', () => {
    expect(() =>
      assertSafeTarget({
        ...SAFE_TARGET_INPUT,
        databaseUrl: TEST_DATABASE_URL,
      }),
    ).toThrow(REFUSE_TEST_DATABASE_MESSAGE);
  });

  it('refuses a host that is not local', () => {
    expect(() =>
      assertSafeTarget({
        ...SAFE_TARGET_INPUT,
        databaseUrl: REMOTE_DATABASE_URL,
      }),
    ).toThrow(REFUSE_REMOTE_HOST_MESSAGE);
  });

  it('refuses a DATABASE_URL that is not a URL', () => {
    expect(() =>
      assertSafeTarget({ ...SAFE_TARGET_INPUT, databaseUrl: NOT_A_URL }),
    ).toThrow(REFUSE_INVALID_URL_MESSAGE);
  });
});
