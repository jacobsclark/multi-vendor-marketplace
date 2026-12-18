import type { FastifyInstance } from 'fastify';
import type { Order } from '@marketplace/shared';
import { z } from 'zod';
import type { Pool } from '../db/pool.js';
import { listOrders } from '../db/queries.js';
import { parseInput } from '../errors.js';

// No authentication in the starter: admin routes are open. Add auth before exposing this anywhere.
const listQuery = z.object({
  limit: z.coerce.number().int().min(1).max(200).default(50),
});

export async function adminRoutes(app: FastifyInstance, opts: { pool: Pool }): Promise<void> {
  const { pool } = opts;

  app.get('/admin/orders', async (request): Promise<Order[]> => {
    const { limit } = parseInput(listQuery, request.query);
    return listOrders(pool, limit);
  });
}
