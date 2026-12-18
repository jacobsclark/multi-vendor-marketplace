import type { FastifyInstance } from 'fastify';
import type { Order } from '@marketplace/shared';
import type { Pool } from '../db/pool.js';
import { getOrder } from '../db/queries.js';
import { notFound, parseInput } from '../errors.js';
import { idParams } from './schemas.js';

export async function orderRoutes(app: FastifyInstance, opts: { pool: Pool }): Promise<void> {
  const { pool } = opts;

  app.get('/orders/:id', async (request): Promise<Order> => {
    const { id } = parseInput(idParams, request.params);
    const order = await getOrder(pool, id);
    if (!order) throw notFound('Order');
    return order;
  });
}
