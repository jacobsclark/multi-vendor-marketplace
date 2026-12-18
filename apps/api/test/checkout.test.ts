import { beforeEach, describe, expect, it } from 'vitest';
import { TEST_CARDS, type Cart, type CheckoutResponse, type Order, type Product } from '@marketplace/shared';
import { createCart, expectErrorShape, MISSING_UUID, productWithStock, putItem, resetData, setupApp } from './helpers.js';

const ctx = setupApp();

beforeEach(async () => {
  await resetData(ctx.pool);
});

const card = (number: string) => ({ number, expiry: '12/30', cvc: '123' });

async function getProduct(id: string): Promise<Product> {
  return (await ctx.app.inject({ method: 'GET', url: `/api/products/${id}` })).json();
}

async function filledCart(): Promise<{ cart: Cart; a: Product; b: Product }> {
  const cart = await createCart(ctx.app);
  const a = await productWithStock(ctx.app, 2);
  const b = await productWithStock(ctx.app, 1, [a.id]);
  expect((await putItem(ctx.app, cart.id, a.id, 2)).statusCode).toBe(200);
  expect((await putItem(ctx.app, cart.id, b.id, 1)).statusCode).toBe(200);
  return { cart, a, b };
}

function checkout(payload: unknown) {
  return ctx.app.inject({ method: 'POST', url: '/api/checkout', payload: payload as object });
}

describe('POST /api/checkout — approved', () => {
  it('creates a paid order, authorizes payment, decrements stock and empties the cart', async () => {
    const { cart, a, b } = await filledCart();
    const total = a.priceCents * 2 + b.priceCents;

    const res = await checkout({ cartId: cart.id, email: 'buyer@example.test', card: card(TEST_CARDS.approve) });
    expect(res.statusCode).toBe(201);
    const { order, payment } = res.json() as CheckoutResponse;

    expect(order.status).toBe('paid');
    expect(order.cartId).toBe(cart.id);
    expect(order.email).toBe('buyer@example.test');
    expect(order.totalCents).toBe(total);
    expect(order.items).toHaveLength(2);
    const oa = order.items.find((i) => i.productId === a.id)!;
    expect(oa).toEqual({ productId: a.id, sellerId: a.sellerId, title: a.title, quantity: 2, unitPriceCents: a.priceCents });
    const ob = order.items.find((i) => i.productId === b.id)!;
    expect(ob.quantity).toBe(1);
    expect(ob.sellerId).toBe(b.sellerId);

    expect(payment.status).toBe('authorized');
    expect(payment.orderId).toBe(order.id);
    expect(payment.amountCents).toBe(total);
    expect(typeof payment.providerRef).toBe('string');
    expect(payment.providerRef.length).toBeGreaterThan(0);

    expect((await getProduct(a.id)).stock).toBe(a.stock - 2);
    expect((await getProduct(b.id)).stock).toBe(b.stock - 1);

    const cartAfter = (await ctx.app.inject({ method: 'GET', url: `/api/carts/${cart.id}` })).json() as Cart;
    expect(cartAfter.items).toEqual([]);
    expect(cartAfter.subtotalCents).toBe(0);

    const got = await ctx.app.inject({ method: 'GET', url: `/api/orders/${order.id}` });
    expect(got.statusCode).toBe(200);
    expect(got.json()).toEqual(order);

    const { rows } = await ctx.pool.query('SELECT status, amount_cents FROM payments WHERE order_id = $1', [order.id]);
    expect(rows).toEqual([{ status: 'authorized', amount_cents: total }]);
  });
});

describe('POST /api/checkout — declined', () => {
  it('returns 402 payment_declined with the order id, marks order payment_failed, keeps stock', async () => {
    const { cart, a, b } = await filledCart();

    const res = await checkout({ cartId: cart.id, email: 'buyer@example.test', card: card(TEST_CARDS.decline) });
    expect(res.statusCode).toBe(402);
    const body = res.json();
    expectErrorShape(body, 'payment_declined');

    const { rows } = await ctx.pool.query<{ id: string }>('SELECT id FROM orders WHERE cart_id = $1', [cart.id]);
    expect(rows).toHaveLength(1);
    const orderId = rows[0]!.id;
    expect(body.error.message).toContain(orderId);

    const order = (await ctx.app.inject({ method: 'GET', url: `/api/orders/${orderId}` })).json() as Order;
    expect(order.status).toBe('payment_failed');

    const pay = await ctx.pool.query('SELECT status FROM payments WHERE order_id = $1', [orderId]);
    expect(pay.rows).toEqual([{ status: 'declined' }]);

    expect((await getProduct(a.id)).stock).toBe(a.stock);
    expect((await getProduct(b.id)).stock).toBe(b.stock);
  });

  it('declines any other 16-digit card number', async () => {
    const { cart } = await filledCart();
    const res = await checkout({ cartId: cart.id, email: 'buyer@example.test', card: card('1'.repeat(16)) });
    expect(res.statusCode).toBe(402);
    expectErrorShape(res.json(), 'payment_declined');
  });
});

describe('POST /api/checkout — errors', () => {
  it('returns 409 cart_empty for an empty cart', async () => {
    const cart = await createCart(ctx.app);
    const res = await checkout({ cartId: cart.id, email: 'buyer@example.test', card: card(TEST_CARDS.approve) });
    expect(res.statusCode).toBe(409);
    expectErrorShape(res.json(), 'cart_empty');
  });

  it('returns 404 for an unknown cart', async () => {
    const res = await checkout({ cartId: MISSING_UUID, email: 'buyer@example.test', card: card(TEST_CARDS.approve) });
    expect(res.statusCode).toBe(404);
    expectErrorShape(res.json(), 'not_found');
  });

  it('returns 409 out_of_stock if stock dropped below the cart quantity', async () => {
    const { cart, a } = await filledCart();
    await ctx.pool.query('UPDATE products SET stock = 1 WHERE id = $1', [a.id]);
    const res = await checkout({ cartId: cart.id, email: 'buyer@example.test', card: card(TEST_CARDS.approve) });
    expect(res.statusCode).toBe(409);
    expectErrorShape(res.json(), 'out_of_stock');
    expect((await getProduct(a.id)).stock).toBe(1);
  });

  const valid = { cartId: MISSING_UUID, email: 'buyer@example.test', card: card(TEST_CARDS.approve) };
  it.each([
    ['missing body', undefined],
    ['missing cartId', { ...valid, cartId: undefined }],
    ['malformed cartId', { ...valid, cartId: 'nope' }],
    ['missing email', { ...valid, email: undefined }],
    ['invalid email', { ...valid, email: 'not-an-email' }],
    ['missing card', { ...valid, card: undefined }],
    ['card without number', { ...valid, card: { expiry: '12/30', cvc: '123' } }],
  ])('returns 400 validation_error for %s', async (_name, payload) => {
    const res = await ctx.app.inject({
      method: 'POST',
      url: '/api/checkout',
      ...(payload === undefined ? {} : { payload: JSON.parse(JSON.stringify(payload)) }),
    });
    expect(res.statusCode).toBe(400);
    expectErrorShape(res.json(), 'validation_error');
  });

  it('validation errors do not create orders', async () => {
    const { cart } = await filledCart();
    const res = await checkout({ cartId: cart.id, email: 'bad', card: card(TEST_CARDS.approve) });
    expect(res.statusCode).toBe(400);
    const { rows } = await ctx.pool.query('SELECT id FROM orders WHERE cart_id = $1', [cart.id]);
    expect(rows).toEqual([]);
  });
});
