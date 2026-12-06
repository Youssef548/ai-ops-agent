import express from 'express';
import { logger } from './lib/logger.js';
import { pool } from './lib/db.js';

function errorStatus(err: unknown): number {
  if (typeof err === 'object' && err !== null) {
    const { status, statusCode } = err as {
      status?: unknown;
      statusCode?: unknown;
    };
    for (const value of [status, statusCode]) {
      if (typeof value === 'number' && value >= 400 && value <= 599) {
        return value;
      }
    }
  }
  return 500;
}

export function createApp(): express.Express {
  const app = express();

  app.use(express.json());

  // Liveness: no database call.
  app.get('/health', (_req, res) => {
    res.status(200).json({ status: 'ok' });
  });

  // Readiness: the database must answer.
  app.get('/ready', async (_req, res) => {
    try {
      await pool.query('SELECT 1');
      res.status(200).json({ status: 'ready' });
    } catch (err) {
      logger.error({ err }, 'readiness check failed');
      res.status(503).json({ status: 'unavailable' });
    }
  });

  app.use((_req, res) => {
    res.status(404).json({ error: 'Not Found' });
  });

  app.use(
    (
      err: unknown,
      _req: express.Request,
      res: express.Response,
      next: express.NextFunction,
    ) => {
      if (res.headersSent) {
        next(err);
        return;
      }
      const status = errorStatus(err);
      if (status >= 500) {
        logger.error({ err }, 'unhandled error');
        res.status(status).json({ error: 'Internal Server Error' });
        return;
      }
      const message = err instanceof Error ? err.message : 'Bad Request';
      res.status(status).json({ error: message });
    },
  );

  return app;
}
