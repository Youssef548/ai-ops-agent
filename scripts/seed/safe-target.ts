import { parse } from 'pg-connection-string';
import {
  DEFAULT_POSTGRES_PORT,
  LOCAL_HOST_ALIAS,
  LOCAL_HOSTS,
  PRODUCTION_NODE_ENV,
  REFUSE_INVALID_URL_MESSAGE,
  REFUSE_PRODUCTION_MESSAGE,
  REFUSE_REMOTE_HOST_MESSAGE,
  REFUSE_TEST_DATABASE_MESSAGE,
  UNIX_SOCKET_PREFIX,
} from './constants.js';
import type {
  DatabaseTarget,
  SafeTargetInput,
} from './interfaces/seed.interface.js';

const isLocalHost = (host: string): boolean =>
  LOCAL_HOSTS.includes(host) || host.startsWith(UNIX_SOCKET_PREFIX);

// Reads the URL with pg's own parser, so ?host= and ?port= overrides count
// exactly as they do when the pool connects. User, password and options such
// as ?sslmode do not choose a database.
function targetOf(databaseUrl: string): DatabaseTarget {
  // pg's parser accepts any text against a base URL; demand a full URL first.
  new URL(databaseUrl);
  const config = parse(databaseUrl);
  const host = config.host ?? '';
  return {
    host: isLocalHost(host) ? LOCAL_HOST_ALIAS : host,
    port: config.port || DEFAULT_POSTGRES_PORT,
    name: config.database ?? '',
  };
}

function parseTarget(databaseUrl: string): DatabaseTarget {
  try {
    return targetOf(databaseUrl);
  } catch {
    throw new Error(REFUSE_INVALID_URL_MESSAGE);
  }
}

const sameDatabase = (a: DatabaseTarget, b: DatabaseTarget): boolean =>
  a.host === b.host && a.port === b.port && a.name === b.name;

// A TEST_DATABASE_URL that is not a URL names no database, so nothing can match it.
function isTestDatabase(
  target: DatabaseTarget,
  testDatabaseUrl: string | undefined,
): boolean {
  if (testDatabaseUrl === undefined) return false;
  try {
    return sameDatabase(target, targetOf(testDatabaseUrl));
  } catch {
    return false;
  }
}

/** Throws unless seeding this database is safe: not production, not the test database, and on this machine. */
export function assertSafeTarget(input: SafeTargetInput): void {
  if (input.nodeEnv === PRODUCTION_NODE_ENV) {
    throw new Error(REFUSE_PRODUCTION_MESSAGE);
  }
  const target = parseTarget(input.databaseUrl);
  if (isTestDatabase(target, input.testDatabaseUrl)) {
    throw new Error(REFUSE_TEST_DATABASE_MESSAGE);
  }
  if (target.host !== LOCAL_HOST_ALIAS) {
    throw new Error(REFUSE_REMOTE_HOST_MESSAGE);
  }
}
