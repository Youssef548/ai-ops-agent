import 'dotenv/config';
import { parseArgs } from 'node:util';
import { config } from '../../src/lib/config.js';
import { closePool } from '../../src/lib/db.js';
import { logger } from '../../src/lib/logger.js';
import {
  SEED_ARG_OPTIONS,
  SEED_FAILED_MESSAGE,
  SEED_LOG_MESSAGE,
} from './constants.js';
import { seedArgsSchema } from './schemas/seed-args.schema.js';
import { assertSafeTarget } from './safe-target.js';
import { runSeed } from './seed.js';

try {
  const { values } = parseArgs({ options: SEED_ARG_OPTIONS });
  const options = seedArgsSchema.parse(values);
  assertSafeTarget({
    nodeEnv: config.nodeEnv,
    databaseUrl: config.databaseUrl,
    testDatabaseUrl: process.env.TEST_DATABASE_URL,
  });
  const report = await runSeed(options);
  logger.info({ options, report }, SEED_LOG_MESSAGE);
} catch (err) {
  logger.error({ err }, SEED_FAILED_MESSAGE);
  process.exitCode = 1;
} finally {
  await closePool();
}
