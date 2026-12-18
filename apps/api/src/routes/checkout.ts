import type { FastifyInstance } from 'fastify';
import type { CheckoutRequest, CheckoutResponse } from '@marketplace/shared';
import { z } from 'zod';
import { withTransaction, type Pool } from '../db/pool.js';
import {
  clearCart,
  createOrder,
  createPayment,
  decrementStock,
  getCart,
  setOrderStatus,
} from '../db/queries.js';
import { AppError, notFound, parseInput } from '../errors.js';
import { authorize } from '../payments/stub.js';
import { uuid } from './schemas.js';

const checkoutBody: z.ZodType<CheckoutRequest> = z.object({
  cartId: uuid,
  email: z.string().trim().email(),
  card: z.object({
    number: z.string().regex(/^\d{16}$/, 'must be 16 digits'),
    expiry: z.string().regex(/^(0[1-9]|1[0-2])\/\d{2}$/, 'must be MM/YY'),
    cvc: z.string().regex(/^\d{3,4}$/, 'must be 3 or 4 digits'),
  }),
});

/**
 * Deliberately naive checkout (see docs/CONTRACT.md): one transaction, stock is checked but not
 * reserved, and the payment stub is called inside the transaction. The order and payment are
 * committed either way; a declined payment is reported to the caller after the commit.
 */
async function checkout(pool: Pool, input: CheckoutRequest): Promise<CheckoutResponse> {
  const result = await withTransaction(pool, async (client) => {
    const cart = await getCart(client, input.cartId);
    if (!cart) throw notFound('Cart');
    if (cart.items.length === 0) throw new AppError(409, 'cart_empty', 'Cart is empty');

    for (const { product, quantity } of cart.items) {
      if (!product.active || quantity > product.stock) {
        throw new AppError(409, 'out_of_stock', `Only ${product.active ? product.stock : 0} of "${product.title}" in stock`);
      }
    }

    const order = await createOrder(client, {
      cartId: cart.id,
      email: input.email,
      totalCents: cart.subtotalCents,
      items: cart.items.map(({ product, quantity }) => ({
        productId: product.id,
        sellerId: product.sellerId,
        title: product.title,
        quantity,
        unitPriceCents: product.priceCents,
      })),
    });

    const auth = authorize({ amountCents: order.totalCents, card: input.card });
    const payment = await createPayment(client, {
      orderId: order.id,
      status: auth.status,
      amountCents: order.totalCents,
      providerRef: auth.providerRef,
    });

    if (auth.status === 'authorized') {
      for (const item of order.items) await decrementStock(client, item.productId, item.quantity);
      await setOrderStatus(client, order.id, 'paid');
      await clearCart(client, cart.id);
      return { order: { ...order, status: 'paid' as const }, payment };
    }

    await setOrderStatus(client, order.id, 'payment_failed');
    return { order: { ...order, status: 'payment_failed' as const }, payment };
  });

  if (result.payment.status === 'declined') {
    throw new AppError(402, 'payment_declined', `Payment declined for order ${result.order.id}`);
  }
  return result;
}

export async function checkoutRoutes(app: FastifyInstance, opts: { pool: Pool }): Promise<void> {
  app.post('/checkout', async (request, reply): Promise<CheckoutResponse> => {
    const input = parseInput(checkoutBody, request.body);
    const response = await checkout(opts.pool, input);
    reply.status(201);
    return response;
  });
}
