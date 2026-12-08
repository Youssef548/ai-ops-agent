import 'dotenv/config';
import { config } from '../../src/lib/config.js';
import { closePool } from '../../src/lib/db.js';
import { logger } from '../../src/lib/logger.js';
import {
  DEFAULT_ORDER_COUNT,
  DEFAULT_SEED,
  SEED_FAILED_MESSAGE,
  SEED_LOG_MESSAGE,
  SEED_STORE,
} from './constants.js';
import { assertSafeTarget } from './safe-target.js';
import { runSeed } from './seed.js';

try {
  assertSafeTarget({
    nodeEnv: config.nodeEnv,
    databaseUrl: config.databaseUrl,
    testDatabaseUrl: process.env.TEST_DATABASE_URL,
  });
  const report = await runSeed({
    store: SEED_STORE,
    seed: DEFAULT_SEED,
    count: DEFAULT_ORDER_COUNT,
  });
  logger.info({ report }, SEED_LOG_MESSAGE);
} catch (err) {
  logger.error({ err }, SEED_FAILED_MESSAGE);
  process.exitCode = 1;
} finally {
  await closePool();
}
