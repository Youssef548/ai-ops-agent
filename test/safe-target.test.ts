import { describe, expect, it } from 'vitest';
import {
  REFUSE_INVALID_URL_MESSAGE,
  REFUSE_PRODUCTION_MESSAGE,
  REFUSE_REMOTE_HOST_MESSAGE,
  REFUSE_TEST_DATABASE_MESSAGE,
} from '../scripts/seed/constants.js';
import { assertSafeTarget } from '../scripts/seed/safe-target.js';
import {
  DEFAULT_PORT_TEST_DATABASE_URL,
  EXPLICIT_DEFAULT_PORT_TEST_DATABASE_URL,
  IPV6_LOOPBACK_DATABASE_URL,
  LOOPBACK_DATABASE_URL,
  LOOPBACK_TEST_DATABASE_URL,
  NOT_A_URL,
  PORT_OVERRIDE_TEST_DATABASE_URL,
  REMOTE_HOST_OVERRIDE_URL,
  UNIX_SOCKET_DATABASE_URL,
  OTHER_PORT_TEST_DATABASE_URL,
  REMOTE_DATABASE_URL,
  SAFE_TARGET_INPUT,
  TEST_DATABASE_URL,
  TEST_DATABASE_URL_WITH_OPTIONS,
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

  it('allows ::1', () => {
    expect(() =>
      assertSafeTarget({
        ...SAFE_TARGET_INPUT,
        databaseUrl: IPV6_LOOPBACK_DATABASE_URL,
      }),
    ).not.toThrow();
  });

  it('allows the same database name on another port', () => {
    expect(() =>
      assertSafeTarget({
        ...SAFE_TARGET_INPUT,
        databaseUrl: OTHER_PORT_TEST_DATABASE_URL,
      }),
    ).not.toThrow();
  });

  it('allows a TEST_DATABASE_URL that is not a URL', () => {
    expect(() =>
      assertSafeTarget({ ...SAFE_TARGET_INPUT, testDatabaseUrl: NOT_A_URL }),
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

  it('refuses the test database written with 127.0.0.1 instead of localhost', () => {
    expect(() =>
      assertSafeTarget({
        ...SAFE_TARGET_INPUT,
        databaseUrl: LOOPBACK_TEST_DATABASE_URL,
      }),
    ).toThrow(REFUSE_TEST_DATABASE_MESSAGE);
  });

  it('refuses the test database with connection options added', () => {
    expect(() =>
      assertSafeTarget({
        ...SAFE_TARGET_INPUT,
        databaseUrl: TEST_DATABASE_URL_WITH_OPTIONS,
      }),
    ).toThrow(REFUSE_TEST_DATABASE_MESSAGE);
  });

  it('refuses the test database with the default port left out', () => {
    expect(() =>
      assertSafeTarget({
        ...SAFE_TARGET_INPUT,
        databaseUrl: DEFAULT_PORT_TEST_DATABASE_URL,
        testDatabaseUrl: EXPLICIT_DEFAULT_PORT_TEST_DATABASE_URL,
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

  it('refuses a remote host given as a ?host= override', () => {
    expect(() =>
      assertSafeTarget({
        ...SAFE_TARGET_INPUT,
        databaseUrl: REMOTE_HOST_OVERRIDE_URL,
      }),
    ).toThrow(REFUSE_REMOTE_HOST_MESSAGE);
  });

  it('refuses the test database reached through a ?port= override', () => {
    expect(() =>
      assertSafeTarget({
        ...SAFE_TARGET_INPUT,
        databaseUrl: PORT_OVERRIDE_TEST_DATABASE_URL,
      }),
    ).toThrow(REFUSE_TEST_DATABASE_MESSAGE);
  });

  it('allows a local Unix socket host', () => {
    expect(() =>
      assertSafeTarget({
        ...SAFE_TARGET_INPUT,
        databaseUrl: UNIX_SOCKET_DATABASE_URL,
      }),
    ).not.toThrow();
  });

  it('refuses a DATABASE_URL that is not a URL', () => {
    expect(() =>
      assertSafeTarget({ ...SAFE_TARGET_INPUT, databaseUrl: NOT_A_URL }),
    ).toThrow(REFUSE_INVALID_URL_MESSAGE);
  });
});
