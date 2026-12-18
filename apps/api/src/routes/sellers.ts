import type { FastifyInstance } from 'fastify';
import type { Seller, SellerWithProducts } from '@marketplace/shared';
import { z } from 'zod';
import type { Pool } from '../db/pool.js';
import { getSellerBySlug, listSellerProducts, listSellers } from '../db/queries.js';
import { notFound, parseInput } from '../errors.js';

const slugParams = z.object({ slug: z.string().min(1).max(200) });

export async function sellerRoutes(app: FastifyInstance, opts: { pool: Pool }): Promise<void> {
  const { pool } = opts;

  app.get('/sellers', async (): Promise<Seller[]> => listSellers(pool));

  app.get('/sellers/:slug', async (request): Promise<SellerWithProducts> => {
    const { slug } = parseInput(slugParams, request.params);
    const seller = await getSellerBySlug(pool, slug);
    if (!seller) throw notFound('Seller');
    const products = await listSellerProducts(pool, seller.id);
    return { ...seller, products };
  });
}
