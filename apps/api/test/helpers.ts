import { afterAll, beforeAll } from 'vitest';
import type { FastifyInstance } from 'fastify';
import type { Cart, Product, Seller, Paginated } from '@marketplace/shared';
import { createPool, type Pool } from '../src/db/pool.js';
import { migrate } from '../src/db/migrate.js';
import { seed } from '../src/db/seed.js';
import { buildApp } from '../src/app.js';

export interface TestContext {
  app: FastifyInstance;
  pool: Pool;
}

/** Re-seed the database (seed() truncates first), so each test file starts from known data. */
export async function resetData(pool: Pool): Promise<void> {
  await seed(pool);
}

/**
 * Registers beforeAll/afterAll hooks: creates a pool from DATABASE_URL, migrates, seeds,
 * builds the app. Returns a context object whose fields are filled in beforeAll.
 */
export function setupApp(): TestContext {
  const ctx = {} as TestContext;
  beforeAll(async () => {
    if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL must be set to run API tests');
    ctx.pool = createPool(process.env.DATABASE_URL);
    await migrate(ctx.pool);
    await resetData(ctx.pool);
    ctx.app = await buildApp({ pool: ctx.pool, logger: false });
    await ctx.app.ready();
  });
  afterAll(async () => {
    await ctx.app?.close();
    await ctx.pool?.end();
  });
  return ctx;
}

export async function listProducts(app: FastifyInstance, query = ''): Promise<Paginated<Product>> {
  const res = await app.inject({ method: 'GET', url: `/api/products${query}` });
  if (res.statusCode !== 200) throw new Error(`GET /api/products${query} -> ${res.statusCode} ${res.body}`);
  return res.json();
}

/** Returns an active product with at least `minStock` units. */
export async function productWithStock(app: FastifyInstance, minStock = 1, skip: string[] = []): Promise<Product> {
  const page = await listProducts(app, '?pageSize=100');
  const p = page.items.find((x) => x.stock >= minStock && !skip.includes(x.id));
  if (!p) throw new Error(`no product with stock >= ${minStock} in seed data`);
  return p;
}

export async function getSellers(app: FastifyInstance): Promise<Seller[]> {
  const res = await app.inject({ method: 'GET', url: '/api/sellers' });
  return res.json();
}

export async function createCart(app: FastifyInstance): Promise<Cart> {
  const res = await app.inject({ method: 'POST', url: '/api/carts' });
  if (res.statusCode !== 201) throw new Error(`POST /api/carts -> ${res.statusCode} ${res.body}`);
  return res.json();
}

export function putItem(app: FastifyInstance, cartId: string, productId: string, quantity: number) {
  return app.inject({ method: 'PUT', url: `/api/carts/${cartId}/items`, payload: { productId, quantity } });
}

export const MISSING_UUID = '00000000-0000-4000-8000-000000000000';

export function expectErrorShape(body: unknown, code?: string): void {
  const b = body as { error?: { code?: unknown; message?: unknown } };
  if (!b || typeof b !== 'object' || !b.error) throw new Error(`not an error body: ${JSON.stringify(body)}`);
  if (typeof b.error.message !== 'string') throw new Error(`error.message not a string: ${JSON.stringify(body)}`);
  if (code !== undefined && b.error.code !== code)
    throw new Error(`expected error code ${code}, got ${String(b.error.code)}`);
}

/**
 * Malformed ids: the contract only lists 404 for these routes, but a 400 validation_error is an
 * acceptable reading too. What must not happen is a 500 (e.g. Postgres rejecting the uuid cast).
 */
export function expectMalformedIdRejected(res: { statusCode: number; json: () => unknown }): void {
  if (res.statusCode !== 400 && res.statusCode !== 404) throw new Error(`expected 400 or 404, got ${res.statusCode}`);
  expectErrorShape(res.json(), res.statusCode === 400 ? 'validation_error' : 'not_found');
}
