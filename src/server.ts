import 'dotenv/config';
import { config } from './lib/config.js';
import { logger } from './lib/logger.js';
import { createApp } from './app.js';
import { closePool } from './lib/db.js';

const app = createApp();

const server = app.listen(config.port, (err?: Error) => {
  if (err) {
    logger.fatal({ err }, 'failed to listen');
    process.exit(1);
  }
  logger.info({ port: config.port }, 'server listening');
});

let shuttingDown = false;

async function shutdown(signal: string): Promise<void> {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info({ signal }, 'shutting down');

  setTimeout(() => {
    logger.error('shutdown timed out, forcing exit');
    process.exit(1);
  }, 10_000).unref();

  // Stop accepting connections, let in-flight requests finish, then close the pool.
  const closed = new Promise<void>((resolve) => server.close(() => resolve()));
  server.closeIdleConnections();
  await closed;
  await closePool();
  process.exit(0);
}

process.on('SIGTERM', () => void shutdown('SIGTERM'));
process.on('SIGINT', () => void shutdown('SIGINT'));
