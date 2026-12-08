import { z } from 'zod';
import {
  DEFAULT_ORDER_COUNT,
  DEFAULT_SEED,
  FAILURE_EVERY,
  MAX_FAIL_EVERY,
  MAX_ORDER_COUNT,
  MAX_SEED,
  MAX_STORE_LENGTH,
  MIN_FAIL_EVERY,
  MIN_ORDER_COUNT,
  MIN_SEED,
  SEED_STORE,
  SeedFlags,
} from '../constants.js';
import type { SeedOptions } from '../interfaces/seed.interface.js';

/**
 * The flags of `pnpm seed` as `parseArgs` hands them over (strings, or
 * undefined for a flag that was left out), checked and turned into the
 * options `runSeed` takes. A left-out flag gets its default.
 */
export const seedArgsSchema = z
  .object({
    [SeedFlags.COUNT]: z.coerce
      .number()
      .int()
      .min(MIN_ORDER_COUNT)
      .max(MAX_ORDER_COUNT)
      .default(DEFAULT_ORDER_COUNT),
    [SeedFlags.SEED]: z.coerce
      .number()
      .int()
      .min(MIN_SEED)
      .max(MAX_SEED)
      .default(DEFAULT_SEED),
    [SeedFlags.FAIL_EVERY]: z.coerce
      .number()
      .int()
      .min(MIN_FAIL_EVERY)
      .max(MAX_FAIL_EVERY)
      .default(FAILURE_EVERY),
    [SeedFlags.STORE]: z
      .string()
      .trim()
      .min(1)
      .max(MAX_STORE_LENGTH)
      .default(SEED_STORE),
  })
  .transform((flags): SeedOptions => ({
    count: flags[SeedFlags.COUNT],
    seed: flags[SeedFlags.SEED],
    failEvery: flags[SeedFlags.FAIL_EVERY],
    store: flags[SeedFlags.STORE],
  }));
