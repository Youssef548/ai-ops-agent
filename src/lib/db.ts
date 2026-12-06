import pg from 'pg';
import { config } from './config.js';
import { logger } from './logger.js';

export const pool = new pg.Pool({
  connectionString: config.databaseUrl,
  connectionTimeoutMillis: 5000,
});

pool.on('error', (err) => logger.error({ err }, 'idle pg client error'));

export async function closePool(): Promise<void> {
  await pool.end();
}
