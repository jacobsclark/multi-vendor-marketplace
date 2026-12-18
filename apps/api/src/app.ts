import Fastify, { type FastifyInstance } from 'fastify';
import type { Pool } from './db/pool.js';
import { registerErrorHandlers } from './errors.js';
import { adminRoutes } from './routes/admin.js';
import { cartRoutes } from './routes/carts.js';
import { checkoutRoutes } from './routes/checkout.js';
import { healthRoutes } from './routes/health.js';
import { orderRoutes } from './routes/orders.js';
import { productRoutes } from './routes/products.js';
import { sellerRoutes } from './routes/sellers.js';

export interface BuildAppOptions {
  pool: Pool;
  logger?: boolean;
}

/** Builds the Fastify app with every `/api` route. The caller owns (and closes) the pool. */
export async function buildApp({ pool, logger = false }: BuildAppOptions): Promise<FastifyInstance> {
  const app = Fastify({ logger });
  registerErrorHandlers(app);

  await app.register(
    async (api) => {
      await api.register(healthRoutes);
      await api.register(productRoutes, { pool });
      await api.register(sellerRoutes, { pool });
      await api.register(cartRoutes, { pool });
      await api.register(checkoutRoutes, { pool });
      await api.register(orderRoutes, { pool });
      await api.register(adminRoutes, { pool });
    },
    { prefix: '/api' },
  );

  await app.ready();
  return app;
}
