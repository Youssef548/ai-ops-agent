import {
  LOCAL_HOSTS,
  PRODUCTION_NODE_ENV,
  REFUSE_INVALID_URL_MESSAGE,
  REFUSE_PRODUCTION_MESSAGE,
  REFUSE_REMOTE_HOST_MESSAGE,
  REFUSE_TEST_DATABASE_MESSAGE,
} from './constants.js';
import type { SafeTargetInput } from './interfaces/seed.interface.js';

function hostOf(databaseUrl: string): string {
  try {
    return new URL(databaseUrl).hostname;
  } catch {
    throw new Error(REFUSE_INVALID_URL_MESSAGE);
  }
}

/** Throws unless seeding this database is safe: not production, not the test database, and on this machine. */
export function assertSafeTarget(input: SafeTargetInput): void {
  if (input.nodeEnv === PRODUCTION_NODE_ENV) {
    throw new Error(REFUSE_PRODUCTION_MESSAGE);
  }
  if (input.databaseUrl === input.testDatabaseUrl) {
    throw new Error(REFUSE_TEST_DATABASE_MESSAGE);
  }
  if (!LOCAL_HOSTS.includes(hostOf(input.databaseUrl))) {
    throw new Error(REFUSE_REMOTE_HOST_MESSAGE);
  }
}
