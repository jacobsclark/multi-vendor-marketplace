import type { FastifyInstance } from 'fastify';
import type { Paginated, Product } from '@marketplace/shared';
import { z } from 'zod';
import type { Pool } from '../db/pool.js';
import { getProduct, listProducts } from '../db/queries.js';
import { notFound, parseInput } from '../errors.js';
import { idParams, uuid } from './schemas.js';

const listQuery = z.object({
  search: z.string().trim().max(200).optional(),
  sellerId: uuid.optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

export async function productRoutes(app: FastifyInstance, opts: { pool: Pool }): Promise<void> {
  const { pool } = opts;

  app.get('/products', async (request): Promise<Paginated<Product>> => {
    const query = parseInput(listQuery, request.query);
    return listProducts(pool, query);
  });

  app.get('/products/:id', async (request): Promise<Product> => {
    const { id } = parseInput(idParams, request.params);
    const product = await getProduct(pool, id);
    if (!product || !product.active) throw notFound('Product');
    return product;
  });
}
