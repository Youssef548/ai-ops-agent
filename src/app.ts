import express from 'express';
import { ZodError } from './lib/schemas/zod-error.schema.js';
import { INVALID_REQUEST_MESSAGE } from './lib/constants.js';
import { NotFoundError } from './lib/errors.js';
import { logger } from './lib/logger.js';
import { pool } from './lib/db.js';
import {
  HttpStatuses,
  MAX_ERROR_STATUS,
  MIN_ERROR_STATUS,
} from './lib/http-status.js';
import { ordersRouter } from './orders/routes.js';
import {
  BAD_REQUEST_MESSAGE,
  HEALTH_BODY,
  INTERNAL_ERROR_MESSAGE,
  NOT_FOUND_MESSAGE,
  ORDERS_MOUNT_PATH,
  READY_BODY,
  UNAVAILABLE_BODY,
} from './constants.js';
import type { ThrownError } from './interfaces/app.interface.js';

function errorStatus(err: unknown): number {
  if (typeof err === 'object' && err !== null) {
    const { status, statusCode } = err as ThrownError;
    for (const value of [status, statusCode]) {
      if (
        typeof value === 'number' &&
        value >= MIN_ERROR_STATUS &&
        value <= MAX_ERROR_STATUS
      ) {
        return value;
      }
    }
  }
  return HttpStatuses.INTERNAL_SERVER_ERROR;
}

export function createApp(): express.Express {
  const app = express();

  app.use(express.json());

  // Liveness: no database call.
  app.get('/health', (_req, res) => {
    res.status(HttpStatuses.OK).json(HEALTH_BODY);
  });

  // Readiness: the database must answer.
  app.get('/ready', async (_req, res) => {
    try {
      await pool.query('SELECT 1');
      res.status(HttpStatuses.OK).json(READY_BODY);
    } catch (err) {
      logger.error({ err }, 'readiness check failed');
      res.status(HttpStatuses.SERVICE_UNAVAILABLE).json(UNAVAILABLE_BODY);
    }
  });

  app.use(ORDERS_MOUNT_PATH, ordersRouter);

  app.use((_req, res) => {
    res.status(HttpStatuses.NOT_FOUND).json({ error: NOT_FOUND_MESSAGE });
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
      // The one place a thrown error becomes an HTTP answer.
      if (err instanceof ZodError) {
        res.status(HttpStatuses.BAD_REQUEST).json({
          error: INVALID_REQUEST_MESSAGE,
          issues: err.issues.map((issue) => ({
            path: issue.path.join('.'),
            message: issue.message,
          })),
        });
        return;
      }
      if (err instanceof NotFoundError) {
        res.status(HttpStatuses.NOT_FOUND).json({ error: err.message });
        return;
      }
      // Anything else is a framework error (body-parser sets a status) or a bug.
      const status = errorStatus(err);
      if (status >= HttpStatuses.INTERNAL_SERVER_ERROR) {
        logger.error({ err }, 'unhandled error');
        res.status(status).json({ error: INTERNAL_ERROR_MESSAGE });
        return;
      }
      const message = err instanceof Error ? err.message : BAD_REQUEST_MESSAGE;
      res.status(status).json({ error: message });
    },
  );

  return app;
}
