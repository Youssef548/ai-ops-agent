import 'dotenv/config';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    env: {
      DATABASE_URL: process.env.TEST_DATABASE_URL ?? '',
      NODE_ENV: 'test',
      LOG_LEVEL: 'silent',
    },
  },
});
