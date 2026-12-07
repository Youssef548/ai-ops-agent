import { z } from 'zod';
import { INVALID_ENVIRONMENT_PREFIX } from './constants.js';

export const envSchema = z.object({
  DATABASE_URL: z.string().min(1),
  PORT: z.coerce.number().int().default(3000),
  NODE_ENV: z
    .enum(['development', 'test', 'production'])
    .default('development'),
  LOG_LEVEL: z
    .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
    .default('info'),
});
export type Env = z.infer<typeof envSchema>;

/** Parses the process environment; throws one Error that lists every problem. */
export function parseEnv(source: NodeJS.ProcessEnv): Env {
  const parsed = envSchema.safeParse(source);
  if (!parsed.success) {
    throw new Error(
      `${INVALID_ENVIRONMENT_PREFIX}${z.prettifyError(parsed.error)}`,
    );
  }
  return parsed.data;
}
