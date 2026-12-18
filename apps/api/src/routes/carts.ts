import type { FastifyInstance } from 'fastify';
import type { Cart } from '@marketplace/shared';
import { z } from 'zod';
import type { Pool } from '../db/pool.js';
import { createCart, getCart, getProduct, setCartItem } from '../db/queries.js';
import { AppError, notFound, parseInput } from '../errors.js';
import { idParams, uuid } from './schemas.js';

const setItemBody = z.object({
  productId: uuid,
  quantity: z.number().int().min(0).max(10_000),
});

export async function cartRoutes(app: FastifyInstance, opts: { pool: Pool }): Promise<void> {
  const { pool } = opts;

  app.post('/carts', async (_request, reply): Promise<Cart> => {
    const cart = await createCart(pool);
    reply.status(201);
    return cart;
  });

  app.get('/carts/:id', async (request): Promise<Cart> => {
    const { id } = parseInput(idParams, request.params);
    const cart = await getCart(pool, id);
    if (!cart) throw notFound('Cart');
    return cart;
  });

  /** Sets (not adds to) the quantity of a product in the cart. Quantity 0 removes it. */
  app.put('/carts/:id/items', async (request): Promise<Cart> => {
    const { id } = parseInput(idParams, request.params);
    const { productId, quantity } = parseInput(setItemBody, request.body);

    const cart = await getCart(pool, id);
    if (!cart) throw notFound('Cart');

    if (quantity > 0) {
      const product = await getProduct(pool, productId);
      if (!product || !product.active) throw notFound('Product');
      if (quantity > product.stock) {
        throw new AppError(409, 'out_of_stock', `Only ${product.stock} of "${product.title}" in stock`);
      }
    }

    await setCartItem(pool, id, productId, quantity);
    return (await getCart(pool, id))!;
  });
}
