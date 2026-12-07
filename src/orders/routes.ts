import { Router } from 'express';
import { listOrdersQuery, orderIdParams } from './schemas/orders.schema.js';
import * as service from './service.js';

export const ordersRouter = Router();

// The HTTP edge: parse params and query here; a ZodError reaches the app's
// error handler, which answers 400. Services only see typed values.

// Registered before /:id so "failed" is not read as an id.
ordersRouter.get('/failed', async (req, res) => {
  const page = listOrdersQuery.parse(req.query);
  res.json(await service.listFailedOrders(page));
});

ordersRouter.get('/:id', async (req, res) => {
  const { id } = orderIdParams.parse(req.params);
  res.json(await service.getOrder(id));
});

ordersRouter.get('/:id/events', async (req, res) => {
  const { id } = orderIdParams.parse(req.params);
  const page = listOrdersQuery.parse(req.query);
  res.json(await service.listOrderEvents(id, page));
});
