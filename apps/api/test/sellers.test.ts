import { describe, expect, it } from 'vitest';
import type { Seller, SellerWithProducts } from '@marketplace/shared';
import { expectErrorShape, listProducts, setupApp } from './helpers.js';

const ctx = setupApp();

describe('GET /api/sellers', () => {
  it('returns 6 sellers ordered by name', async () => {
    const res = await ctx.app.inject({ method: 'GET', url: '/api/sellers' });
    expect(res.statusCode).toBe(200);
    const sellers = res.json() as Seller[];
    expect(sellers).toHaveLength(6);
    for (const s of sellers) {
      expect(s).toMatchObject({
        id: expect.any(String),
        slug: expect.any(String),
        name: expect.any(String),
        description: expect.any(String),
        createdAt: expect.any(String),
      });
    }
    const names = sellers.map((s) => s.name);
    expect(names).toEqual([...names].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0)));
    expect(new Set(sellers.map((s) => s.slug)).size).toBe(6);
  });
});

describe('GET /api/sellers/:slug', () => {
  it('returns the seller with its active products', async () => {
    const sellers = (await ctx.app.inject({ method: 'GET', url: '/api/sellers' })).json() as Seller[];
    const seller = sellers[1]!;
    const res = await ctx.app.inject({ method: 'GET', url: `/api/sellers/${seller.slug}` });
    expect(res.statusCode).toBe(200);
    const body = res.json() as SellerWithProducts;
    expect(body).toMatchObject(seller);
    expect(Array.isArray(body.products)).toBe(true);
    const filtered = await listProducts(ctx.app, `?sellerId=${seller.id}&pageSize=100`);
    expect(body.products.map((p) => p.id).sort()).toEqual(filtered.items.map((p) => p.id).sort());
    for (const p of body.products) expect(p.sellerId).toBe(seller.id);
  });

  it('returns 404 not_found for an unknown slug', async () => {
    const res = await ctx.app.inject({ method: 'GET', url: '/api/sellers/no-such-seller-xyz' });
    expect(res.statusCode).toBe(404);
    expectErrorShape(res.json(), 'not_found');
  });
});
