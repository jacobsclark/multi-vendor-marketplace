import { describe, expect, it } from 'vitest';
import type { Cart } from '@marketplace/shared';
import { createCart, expectErrorShape, expectMalformedIdRejected, MISSING_UUID, productWithStock, putItem, setupApp } from './helpers.js';

const ctx = setupApp();

describe('POST /api/carts', () => {
  it('creates an empty cart with 201', async () => {
    const res = await ctx.app.inject({ method: 'POST', url: '/api/carts' });
    expect(res.statusCode).toBe(201);
    const cart = res.json() as Cart;
    expect(cart.id).toMatch(/^[0-9a-f-]{36}$/i);
    expect(cart.items).toEqual([]);
    expect(cart.subtotalCents).toBe(0);
    expect(Number.isNaN(Date.parse(cart.createdAt))).toBe(false);
  });
});

describe('GET /api/carts/:id', () => {
  it('returns an existing cart', async () => {
    const cart = await createCart(ctx.app);
    const res = await ctx.app.inject({ method: 'GET', url: `/api/carts/${cart.id}` });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual(cart);
  });

  it('returns 404 for an unknown cart', async () => {
    const res = await ctx.app.inject({ method: 'GET', url: `/api/carts/${MISSING_UUID}` });
    expect(res.statusCode).toBe(404);
    expectErrorShape(res.json(), 'not_found');
  });

  it('returns 404 for a malformed cart id', async () => {
    const res = await ctx.app.inject({ method: 'GET', url: '/api/carts/not-a-uuid' });
    expectMalformedIdRejected(res);
  });
});

describe('PUT /api/carts/:id/items', () => {
  it('adds an item and computes totals', async () => {
    const cart = await createCart(ctx.app);
    const product = await productWithStock(ctx.app, 2);
    const res = await putItem(ctx.app, cart.id, product.id, 2);
    expect(res.statusCode).toBe(200);
    const body = res.json() as Cart;
    expect(body.id).toBe(cart.id);
    expect(body.items).toHaveLength(1);
    const item = body.items[0]!;
    expect(item.productId).toBe(product.id);
    expect(item.quantity).toBe(2);
    expect(item.product.id).toBe(product.id);
    expect(item.lineTotalCents).toBe(product.priceCents * 2);
    expect(body.subtotalCents).toBe(product.priceCents * 2);

    const got = (await ctx.app.inject({ method: 'GET', url: `/api/carts/${cart.id}` })).json() as Cart;
    expect(got).toEqual(body);
  });

  it('sets (not increments) quantity on update and sums multiple items', async () => {
    const cart = await createCart(ctx.app);
    const a = await productWithStock(ctx.app, 3);
    const b = await productWithStock(ctx.app, 1, [a.id]);
    await putItem(ctx.app, cart.id, a.id, 1);
    await putItem(ctx.app, cart.id, b.id, 1);
    const res = await putItem(ctx.app, cart.id, a.id, 3);
    expect(res.statusCode).toBe(200);
    const body = res.json() as Cart;
    expect(body.items).toHaveLength(2);
    const ia = body.items.find((i) => i.productId === a.id)!;
    expect(ia.quantity).toBe(3);
    expect(body.subtotalCents).toBe(a.priceCents * 3 + b.priceCents);
  });

  it('removes an item when quantity is 0', async () => {
    const cart = await createCart(ctx.app);
    const product = await productWithStock(ctx.app, 1);
    await putItem(ctx.app, cart.id, product.id, 1);
    const res = await putItem(ctx.app, cart.id, product.id, 0);
    expect(res.statusCode).toBe(200);
    const body = res.json() as Cart;
    expect(body.items).toEqual([]);
    expect(body.subtotalCents).toBe(0);
  });

  it('allows quantity equal to stock, rejects quantity above stock with 409 out_of_stock', async () => {
    const cart = await createCart(ctx.app);
    const product = await productWithStock(ctx.app, 1);
    const ok = await putItem(ctx.app, cart.id, product.id, product.stock);
    expect(ok.statusCode).toBe(200);
    const res = await putItem(ctx.app, cart.id, product.id, product.stock + 1);
    expect(res.statusCode).toBe(409);
    expectErrorShape(res.json(), 'out_of_stock');
    // cart unchanged
    const got = (await ctx.app.inject({ method: 'GET', url: `/api/carts/${cart.id}` })).json() as Cart;
    expect(got.items[0]!.quantity).toBe(product.stock);
  });

  it('returns 404 for an unknown product', async () => {
    const cart = await createCart(ctx.app);
    const res = await putItem(ctx.app, cart.id, MISSING_UUID, 1);
    expect(res.statusCode).toBe(404);
    expectErrorShape(res.json(), 'not_found');
  });

  it('returns 404 for an unknown cart', async () => {
    const product = await productWithStock(ctx.app, 1);
    const res = await putItem(ctx.app, MISSING_UUID, product.id, 1);
    expect(res.statusCode).toBe(404);
    expectErrorShape(res.json(), 'not_found');
  });

  it.each([
    ['negative quantity', { quantity: -1 }],
    ['fractional quantity', { quantity: 1.5 }],
    ['string quantity', { quantity: 'two' }],
    ['missing quantity', { quantity: undefined }],
    ['missing productId', { productId: undefined }],
    ['malformed productId', { productId: 'not-a-uuid' }],
  ])('rejects %s with 400', async (_name, override) => {
    const cart = await createCart(ctx.app);
    const product = await productWithStock(ctx.app, 1);
    const payload: Record<string, unknown> = { productId: product.id, quantity: 1, ...override };
    for (const k of Object.keys(payload)) if (payload[k] === undefined) delete payload[k];
    const res = await ctx.app.inject({ method: 'PUT', url: `/api/carts/${cart.id}/items`, payload });
    expect(res.statusCode).toBe(400);
    expectErrorShape(res.json(), 'validation_error');
  });
});
