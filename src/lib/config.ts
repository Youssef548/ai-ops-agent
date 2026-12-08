import { parseEnv } from './schemas/env.schema.js';

const env = parseEnv(process.env);

export const config = Object.freeze({
  databaseUrl: env.DATABASE_URL,
  port: env.PORT,
  nodeEnv: env.NODE_ENV,
  logLevel: env.LOG_LEVEL,
});
