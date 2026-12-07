import { Router } from 'express';
import { z } from 'zod';
import {
  DEFAULT_PAGE_SIZE,
  MAX_PAGE_SIZE,
  MIN_PAGE_SIZE,
} from '../lib/constants.js';
import { bigintIdSchema, parseOr400 } from '../lib/validate.js';
import * as service from './service.js';

const idParams = z.object({ id: bigintIdSchema });

const listQuery = z.object({
  limit: z.coerce
    .number()
    .int()
    .min(MIN_PAGE_SIZE)
    .max(MAX_PAGE_SIZE)
    .default(DEFAULT_PAGE_SIZE),
  cursor: z.string().min(1).optional(),
});

export const ordersRouter = Router();

// Registered before /:id so "failed" is not read as an id.
ordersRouter.get('/failed', async (req, res) => {
  const query = parseOr400(listQuery, req.query);
  res.json(await service.listFailedOrders(query));
});

ordersRouter.get('/:id', async (req, res) => {
  const { id } = parseOr400(idParams, req.params);
  res.json(await service.getOrder(id));
});

ordersRouter.get('/:id/events', async (req, res) => {
  const { id } = parseOr400(idParams, req.params);
  const query = parseOr400(listQuery, req.query);
  res.json(await service.listOrderEvents(id, query));
});
