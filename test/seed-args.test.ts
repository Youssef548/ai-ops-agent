import { describe, expect, it } from 'vitest';
import {
  DEFAULT_ORDER_COUNT,
  DEFAULT_SEED,
  FAILURE_EVERY,
  MAX_ORDER_COUNT,
  MAX_SEED,
  SEED_STORE,
  SeedFlags,
} from '../scripts/seed/constants.js';
import { seedArgsSchema } from '../scripts/seed/schemas/seed-args.schema.js';
import {
  BAD_COUNT_FLAGS,
  BAD_FAIL_EVERY_FLAGS,
  BAD_SEED_FLAGS,
  EMPTY_STORE_FLAG,
  FLAG_COUNT,
  FLAG_FAIL_EVERY,
  FLAG_PARSED_COUNT,
  FLAG_PARSED_FAIL_EVERY,
  FLAG_PARSED_SEED,
  FLAG_SEED,
  FLAG_STORE,
  FLAG_STORE_PADDED,
  MAX_COUNT_FLAG,
  MAX_SEED_FLAG,
  OVERLONG_STORE_FLAG,
  ZERO_FLAG,
} from './support/seed.constants.js';

describe('seedArgsSchema', () => {
  it('gives every default when no flag is passed', () => {
    expect(seedArgsSchema.parse({})).toEqual({
      count: DEFAULT_ORDER_COUNT,
      seed: DEFAULT_SEED,
      failEvery: FAILURE_EVERY,
      store: SEED_STORE,
    });
  });

  it('turns the flag strings into the options runSeed takes', () => {
    expect(
      seedArgsSchema.parse({
        [SeedFlags.COUNT]: FLAG_COUNT,
        [SeedFlags.SEED]: FLAG_SEED,
        [SeedFlags.FAIL_EVERY]: FLAG_FAIL_EVERY,
        [SeedFlags.STORE]: FLAG_STORE,
      }),
    ).toEqual({
      count: FLAG_PARSED_COUNT,
      seed: FLAG_PARSED_SEED,
      failEvery: FLAG_PARSED_FAIL_EVERY,
      store: FLAG_STORE,
    });
  });

  it('keeps the defaults of the flags that were left out', () => {
    expect(seedArgsSchema.parse({ [SeedFlags.COUNT]: FLAG_COUNT })).toEqual({
      count: FLAG_PARSED_COUNT,
      seed: DEFAULT_SEED,
      failEvery: FAILURE_EVERY,
      store: SEED_STORE,
    });
  });

  it('trims the store name', () => {
    expect(
      seedArgsSchema.parse({ [SeedFlags.STORE]: FLAG_STORE_PADDED }).store,
    ).toBe(FLAG_STORE);
  });

  it('accepts the largest count and seed, and a seed of 0', () => {
    expect(
      seedArgsSchema.parse({
        [SeedFlags.COUNT]: MAX_COUNT_FLAG,
        [SeedFlags.SEED]: MAX_SEED_FLAG,
      }),
    ).toMatchObject({ count: MAX_ORDER_COUNT, seed: MAX_SEED });
    expect(seedArgsSchema.parse({ [SeedFlags.SEED]: ZERO_FLAG }).seed).toBe(0);
  });

  it.each(BAD_COUNT_FLAGS)('rejects --count %j', (value) => {
    expect(seedArgsSchema.safeParse({ [SeedFlags.COUNT]: value }).success).toBe(
      false,
    );
  });

  it.each(BAD_FAIL_EVERY_FLAGS)('rejects --fail-every %j', (value) => {
    expect(
      seedArgsSchema.safeParse({ [SeedFlags.FAIL_EVERY]: value }).success,
    ).toBe(false);
  });

  it.each(BAD_SEED_FLAGS)('rejects --seed %j', (value) => {
    expect(seedArgsSchema.safeParse({ [SeedFlags.SEED]: value }).success).toBe(
      false,
    );
  });

  it.each([EMPTY_STORE_FLAG, OVERLONG_STORE_FLAG])(
    'rejects --store %j',
    (value) => {
      expect(
        seedArgsSchema.safeParse({ [SeedFlags.STORE]: value }).success,
      ).toBe(false);
    },
  );
});
