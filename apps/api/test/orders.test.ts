import { describe, expect, it } from 'vitest';
import { TEST_CARDS, type CheckoutResponse, type Order } from '@marketplace/shared';
import { createCart, expectErrorShape, expectMalformedIdRejected, MISSING_UUID, productWithStock, putItem, setupApp } from './helpers.js';

const ctx = setupApp();

async function placeOrder(email: string): Promise<Order> {
  const cart = await createCart(ctx.app);
  const p = await productWithStock(ctx.app, 1);
  expect((await putItem(ctx.app, cart.id, p.id, 1)).statusCode).toBe(200);
  const res = await ctx.app.inject({
    method: 'POST',
    url: '/api/checkout',
    payload: { cartId: cart.id, email, card: { number: TEST_CARDS.approve, expiry: '12/30', cvc: '123' } },
  });
  expect(res.statusCode).toBe(201);
  return (res.json() as CheckoutResponse).order;
}

describe('GET /api/orders/:id', () => {
  it('returns an order', async () => {
    const order = await placeOrder('one@example.test');
    const res = await ctx.app.inject({ method: 'GET', url: `/api/orders/${order.id}` });
    expect(res.statusCode).toBe(200);
    const got = res.json() as Order;
    expect(got).toEqual(order);
    expect(got.items).toHaveLength(1);
  });

  it('returns 404 for an unknown order', async () => {
    const res = await ctx.app.inject({ method: 'GET', url: `/api/orders/${MISSING_UUID}` });
    expect(res.statusCode).toBe(404);
    expectErrorShape(res.json(), 'not_found');
  });

  it('returns 404 for a malformed order id', async () => {
    const res = await ctx.app.inject({ method: 'GET', url: '/api/orders/not-a-uuid' });
    expectMalformedIdRejected(res);
  });
});

describe('GET /api/admin/orders', () => {
  it('lists orders newest first and honours limit', async () => {
    const first = await placeOrder('a@example.test');
    await new Promise((r) => setTimeout(r, 20));
    const second = await placeOrder('b@example.test');
    await new Promise((r) => setTimeout(r, 20));
    const third = await placeOrder('c@example.test');

    const res = await ctx.app.inject({ method: 'GET', url: '/api/admin/orders' });
    expect(res.statusCode).toBe(200);
    const orders = res.json() as Order[];
    const ids = orders.map((o) => o.id);
    expect(ids.indexOf(third.id)).toBeLessThan(ids.indexOf(second.id));
    expect(ids.indexOf(second.id)).toBeLessThan(ids.indexOf(first.id));
    expect(ids.indexOf(first.id)).toBeGreaterThanOrEqual(0);
    for (let i = 1; i < orders.length; i++) {
      expect(Date.parse(orders[i - 1]!.createdAt)).toBeGreaterThanOrEqual(Date.parse(orders[i]!.createdAt));
    }
    expect(orders.find((o) => o.id === third.id)).toEqual(third);

    const limited = (await ctx.app.inject({ method: 'GET', url: '/api/admin/orders?limit=2' })).json() as Order[];
    expect(limited.map((o) => o.id)).toEqual([third.id, second.id]);
  });

  it('defaults to at most 50 orders', async () => {
    const res = await ctx.app.inject({ method: 'GET', url: '/api/admin/orders' });
    expect((res.json() as Order[]).length).toBeLessThanOrEqual(50);
  });
});
