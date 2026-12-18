import { describe, expect, it } from 'vitest';
import type { Product } from '@marketplace/shared';
import { expectErrorShape, expectMalformedIdRejected, getSellers, listProducts, MISSING_UUID, setupApp } from './helpers.js';
import { INACTIVE_PRODUCTS, productId } from '../src/db/seed.js';

// Seed: 60 products, some inactive (hidden from listings).
const ACTIVE = 60 - INACTIVE_PRODUCTS.length;

const ctx = setupApp();

function expectProductShape(p: Product) {
  expect(p).toMatchObject({
    id: expect.any(String),
    sellerId: expect.any(String),
    sellerName: expect.any(String),
    title: expect.any(String),
    description: expect.any(String),
    priceCents: expect.any(Number),
    currency: 'USD',
    stock: expect.any(Number),
    active: true,
    createdAt: expect.any(String),
  });
  expect(Number.isInteger(p.priceCents)).toBe(true);
  expect(p.priceCents).toBeGreaterThan(0);
  expect(p.imageUrl === null || typeof p.imageUrl === 'string').toBe(true);
  expect(Number.isNaN(Date.parse(p.createdAt))).toBe(false);
}

describe('GET /api/products', () => {
  it('returns the first page with defaults (page 1, pageSize 20)', async () => {
    const page = await listProducts(ctx.app);
    expect(page.page).toBe(1);
    expect(page.pageSize).toBe(20);
    expect(page.total).toBe(ACTIVE);
    expect(page.items).toHaveLength(20);
    page.items.forEach(expectProductShape);
  });

  it('orders by created_at desc, then id', async () => {
    const page = await listProducts(ctx.app, '?pageSize=100');
    const items = page.items;
    for (let i = 1; i < items.length; i++) {
      const a = items[i - 1]!;
      const b = items[i]!;
      const ta = Date.parse(a.createdAt);
      const tb = Date.parse(b.createdAt);
      expect(ta).toBeGreaterThanOrEqual(tb);
      if (ta === tb) expect(a.id < b.id).toBe(true);
    }
  });

  it('paginates without overlap', async () => {
    const p1 = await listProducts(ctx.app, '?page=1&pageSize=25');
    const p2 = await listProducts(ctx.app, '?page=2&pageSize=25');
    const p3 = await listProducts(ctx.app, '?page=3&pageSize=25');
    expect(p1.items).toHaveLength(25);
    expect(p2.items).toHaveLength(25);
    expect(p3.items).toHaveLength(ACTIVE - 50);
    expect(p2.page).toBe(2);
    expect(p2.pageSize).toBe(25);
    const ids = [...p1.items, ...p2.items, ...p3.items].map((p) => p.id);
    expect(new Set(ids).size).toBe(ACTIVE);
    const all = await listProducts(ctx.app, '?pageSize=100');
    expect(ids).toEqual(all.items.map((p) => p.id));
  });

  it('returns an empty page past the end', async () => {
    const page = await listProducts(ctx.app, '?page=10&pageSize=20');
    expect(page.items).toEqual([]);
    expect(page.total).toBe(ACTIVE);
  });

  it('accepts pageSize=100 and rejects pageSize above 100 with 400', async () => {
    const ok = await listProducts(ctx.app, '?pageSize=100');
    expect(ok.items).toHaveLength(ACTIVE);
    const res = await ctx.app.inject({ method: 'GET', url: '/api/products?pageSize=101' });
    expect(res.statusCode).toBe(400);
    expectErrorShape(res.json(), 'validation_error');
  });

  it.each(['page=0', 'page=-1', 'page=abc', 'pageSize=0', 'pageSize=abc', 'sellerId=not-a-uuid'])(
    'rejects invalid query %s with 400',
    async (q) => {
      const res = await ctx.app.inject({ method: 'GET', url: `/api/products?${q}` });
      expect(res.statusCode).toBe(400);
      expectErrorShape(res.json(), 'validation_error');
    },
  );

  it('searches by title text', async () => {
    const all = await listProducts(ctx.app, '?pageSize=100');
    const target = all.items[7]!;
    const term = target.title;
    const page = await listProducts(ctx.app, `?search=${encodeURIComponent(term)}&pageSize=100`);
    expect(page.items.map((p) => p.id)).toContain(target.id);
    expect(page.total).toBe(page.items.length);
    expect(page.total).toBeLessThan(ACTIVE);
  });

  it('search is case-insensitive substring match on title', async () => {
    const all = await listProducts(ctx.app, '?pageSize=100');
    const target = all.items[3]!;
    const word = target.title.split(/\s+/).find((w) => w.length >= 4) ?? target.title;
    const page = await listProducts(ctx.app, `?search=${encodeURIComponent(word.toUpperCase())}&pageSize=100`);
    expect(page.items.map((p) => p.id)).toContain(target.id);
  });

  it('returns no results for a nonsense search', async () => {
    const page = await listProducts(ctx.app, '?search=zzqqxxnotaproduct');
    expect(page.items).toEqual([]);
    expect(page.total).toBe(0);
  });

  it('filters by sellerId', async () => {
    const sellers = await getSellers(ctx.app);
    const seller = sellers[0]!;
    const page = await listProducts(ctx.app, `?sellerId=${seller.id}&pageSize=100`);
    expect(page.total).toBeGreaterThan(0);
    expect(page.total).toBeLessThan(ACTIVE);
    for (const p of page.items) {
      expect(p.sellerId).toBe(seller.id);
      expect(p.sellerName).toBe(seller.name);
    }
    // all sellers together cover every product
    let sum = 0;
    for (const s of sellers) sum += (await listProducts(ctx.app, `?sellerId=${s.id}`)).total;
    expect(sum).toBe(ACTIVE);
  });

  it('returns an empty list for an unknown sellerId', async () => {
    const page = await listProducts(ctx.app, `?sellerId=${MISSING_UUID}`);
    expect(page.total).toBe(0);
    expect(page.items).toEqual([]);
  });

  it('never lists seeded inactive products', async () => {
    const all = await listProducts(ctx.app, '?pageSize=100');
    const ids = all.items.map((p) => p.id);
    for (const n of INACTIVE_PRODUCTS) expect(ids).not.toContain(productId(n));
  });

  it('hides products deactivated at runtime', async () => {
    const all = await listProducts(ctx.app, '?pageSize=100');
    const target = all.items[0]!;
    await ctx.pool.query('UPDATE products SET active = false WHERE id = $1', [target.id]);
    try {
      const after = await listProducts(ctx.app, '?pageSize=100');
      expect(after.total).toBe(ACTIVE - 1);
      expect(after.items.map((p) => p.id)).not.toContain(target.id);
      const searched = await listProducts(ctx.app, `?search=${encodeURIComponent(target.title)}`);
      expect(searched.items.map((p) => p.id)).not.toContain(target.id);
    } finally {
      await ctx.pool.query('UPDATE products SET active = true WHERE id = $1', [target.id]);
    }
  });
});

describe('GET /api/products/:id', () => {
  it('returns a product', async () => {
    const all = await listProducts(ctx.app);
    const target = all.items[0]!;
    const res = await ctx.app.inject({ method: 'GET', url: `/api/products/${target.id}` });
    expect(res.statusCode).toBe(200);
    const p = res.json() as Product;
    expectProductShape(p);
    expect(p).toEqual(target);
  });

  it('returns 404 not_found for an unknown id', async () => {
    const res = await ctx.app.inject({ method: 'GET', url: `/api/products/${MISSING_UUID}` });
    expect(res.statusCode).toBe(404);
    expectErrorShape(res.json(), 'not_found');
  });

  it('returns 404 not_found for a malformed id (400 or 404, never 500)', async () => {
    const res = await ctx.app.inject({ method: 'GET', url: '/api/products/not-a-uuid' });
    expectMalformedIdRejected(res);
  });
});
