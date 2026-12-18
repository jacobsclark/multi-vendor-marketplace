// Typed SQL used by the routes. Rows come back snake_case and are mapped to the shared camelCase types.
import type {
  Cart,
  CartItem,
  Order,
  OrderItem,
  OrderStatus,
  Paginated,
  Payment,
  PaymentStatus,
  Product,
  Seller,
} from '@marketplace/shared';
import type { Pool, PoolClient } from './pool.js';

/** Anything we can run a query on: the pool, or a client inside a transaction. */
export type Db = Pool | PoolClient;

// ---------------------------------------------------------------------------
// Row types and mappers
// ---------------------------------------------------------------------------

interface SellerRow {
  id: string;
  slug: string;
  name: string;
  description: string;
  created_at: Date;
}

interface ProductRow {
  id: string;
  seller_id: string;
  seller_name: string;
  title: string;
  description: string;
  price_cents: number;
  currency: string;
  stock: number;
  image_url: string | null;
  active: boolean;
  created_at: Date;
}

interface OrderRow {
  id: string;
  cart_id: string;
  email: string;
  status: OrderStatus;
  total_cents: number;
  created_at: Date;
}

interface OrderItemRow {
  order_id: string;
  product_id: string;
  seller_id: string;
  title: string;
  quantity: number;
  unit_price_cents: number;
}

interface PaymentRow {
  id: string;
  order_id: string;
  status: PaymentStatus;
  amount_cents: number;
  provider_ref: string;
  created_at: Date;
}

const toSeller = (r: SellerRow): Seller => ({
  id: r.id,
  slug: r.slug,
  name: r.name,
  description: r.description,
  createdAt: r.created_at.toISOString(),
});

const toProduct = (r: ProductRow): Product => ({
  id: r.id,
  sellerId: r.seller_id,
  sellerName: r.seller_name,
  title: r.title,
  description: r.description,
  priceCents: r.price_cents,
  currency: r.currency as Product['currency'],
  stock: r.stock,
  imageUrl: r.image_url,
  active: r.active,
  createdAt: r.created_at.toISOString(),
});

const toOrderItem = (r: OrderItemRow): OrderItem => ({
  productId: r.product_id,
  sellerId: r.seller_id,
  title: r.title,
  quantity: r.quantity,
  unitPriceCents: r.unit_price_cents,
});

const toOrder = (r: OrderRow, items: OrderItem[]): Order => ({
  id: r.id,
  cartId: r.cart_id,
  email: r.email,
  status: r.status,
  totalCents: r.total_cents,
  items,
  createdAt: r.created_at.toISOString(),
});

const toPayment = (r: PaymentRow): Payment => ({
  id: r.id,
  orderId: r.order_id,
  status: r.status,
  amountCents: r.amount_cents,
  providerRef: r.provider_ref,
  createdAt: r.created_at.toISOString(),
});

// ---------------------------------------------------------------------------
// Sellers and products
// ---------------------------------------------------------------------------

const PRODUCT_COLUMNS = `
  p.id, p.seller_id, s.name AS seller_name, p.title, p.description, p.price_cents,
  p.currency, p.stock, p.image_url, p.active, p.created_at`;

export interface ListProductsOptions {
  search?: string;
  sellerId?: string;
  page: number;
  pageSize: number;
}

/** Active products, newest first, optionally filtered by a case-insensitive text search and/or seller. */
export async function listProducts(db: Db, opts: ListProductsOptions): Promise<Paginated<Product>> {
  const conditions = ['p.active'];
  const params: unknown[] = [];
  if (opts.search) {
    params.push(`%${escapeLike(opts.search)}%`);
    conditions.push(`(p.title ILIKE $${params.length} OR p.description ILIKE $${params.length})`);
  }
  if (opts.sellerId) {
    params.push(opts.sellerId);
    conditions.push(`p.seller_id = $${params.length}`);
  }
  const where = conditions.join(' AND ');

  const countResult = await db.query<{ total: number }>(
    `SELECT count(*)::int AS total FROM products p WHERE ${where}`,
    params,
  );

  const offset = (opts.page - 1) * opts.pageSize;
  const rows = await db.query<ProductRow>(
    `SELECT ${PRODUCT_COLUMNS}
       FROM products p JOIN sellers s ON s.id = p.seller_id
      WHERE ${where}
      ORDER BY p.created_at DESC, p.id
      LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
    [...params, opts.pageSize, offset],
  );

  return {
    items: rows.rows.map(toProduct),
    total: countResult.rows[0]?.total ?? 0,
    page: opts.page,
    pageSize: opts.pageSize,
  };
}

/** Escapes LIKE wildcards so user input is matched literally. */
function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (c) => `\\${c}`);
}

/** A product by id, including inactive ones (callers decide whether inactive is visible). */
export async function getProduct(db: Db, id: string): Promise<Product | null> {
  const { rows } = await db.query<ProductRow>(
    `SELECT ${PRODUCT_COLUMNS} FROM products p JOIN sellers s ON s.id = p.seller_id WHERE p.id = $1`,
    [id],
  );
  return rows[0] ? toProduct(rows[0]) : null;
}

export async function listSellers(db: Db): Promise<Seller[]> {
  const { rows } = await db.query<SellerRow>(
    'SELECT id, slug, name, description, created_at FROM sellers ORDER BY name, id',
  );
  return rows.map(toSeller);
}

export async function getSellerBySlug(db: Db, slug: string): Promise<Seller | null> {
  const { rows } = await db.query<SellerRow>(
    'SELECT id, slug, name, description, created_at FROM sellers WHERE slug = $1',
    [slug],
  );
  return rows[0] ? toSeller(rows[0]) : null;
}

/** All active products of a seller, newest first. */
export async function listSellerProducts(db: Db, sellerId: string): Promise<Product[]> {
  const { rows } = await db.query<ProductRow>(
    `SELECT ${PRODUCT_COLUMNS}
       FROM products p JOIN sellers s ON s.id = p.seller_id
      WHERE p.seller_id = $1 AND p.active
      ORDER BY p.created_at DESC, p.id`,
    [sellerId],
  );
  return rows.map(toProduct);
}

/** Subtracts sold quantity from a product's stock. */
export async function decrementStock(db: Db, productId: string, quantity: number): Promise<void> {
  await db.query('UPDATE products SET stock = stock - $2 WHERE id = $1', [productId, quantity]);
}

// ---------------------------------------------------------------------------
// Carts
// ---------------------------------------------------------------------------

export async function createCart(db: Db): Promise<Cart> {
  const { rows } = await db.query<{ id: string; created_at: Date }>(
    'INSERT INTO carts DEFAULT VALUES RETURNING id, created_at',
  );
  const row = rows[0]!;
  return { id: row.id, items: [], subtotalCents: 0, createdAt: row.created_at.toISOString() };
}

/** A cart with its items and their current product data, or null if the cart does not exist. */
export async function getCart(db: Db, id: string): Promise<Cart | null> {
  const cartResult = await db.query<{ id: string; created_at: Date }>(
    'SELECT id, created_at FROM carts WHERE id = $1',
    [id],
  );
  const cart = cartResult.rows[0];
  if (!cart) return null;

  const itemsResult = await db.query<ProductRow & { quantity: number }>(
    `SELECT ci.quantity, ${PRODUCT_COLUMNS}
       FROM cart_items ci
       JOIN products p ON p.id = ci.product_id
       JOIN sellers s ON s.id = p.seller_id
      WHERE ci.cart_id = $1
      ORDER BY p.title, p.id`,
    [id],
  );

  const items: CartItem[] = itemsResult.rows.map((row) => {
    const product = toProduct(row);
    return {
      productId: product.id,
      quantity: row.quantity,
      product,
      lineTotalCents: product.priceCents * row.quantity,
    };
  });

  return {
    id: cart.id,
    items,
    subtotalCents: items.reduce((sum, item) => sum + item.lineTotalCents, 0),
    createdAt: cart.created_at.toISOString(),
  };
}

/** Sets the quantity of a product in a cart; 0 removes the line. */
export async function setCartItem(db: Db, cartId: string, productId: string, quantity: number): Promise<void> {
  if (quantity === 0) {
    await db.query('DELETE FROM cart_items WHERE cart_id = $1 AND product_id = $2', [cartId, productId]);
    return;
  }
  await db.query(
    `INSERT INTO cart_items (cart_id, product_id, quantity) VALUES ($1, $2, $3)
     ON CONFLICT (cart_id, product_id) DO UPDATE SET quantity = EXCLUDED.quantity`,
    [cartId, productId, quantity],
  );
}

export async function clearCart(db: Db, cartId: string): Promise<void> {
  await db.query('DELETE FROM cart_items WHERE cart_id = $1', [cartId]);
}

// ---------------------------------------------------------------------------
// Orders and payments
// ---------------------------------------------------------------------------

export interface NewOrder {
  cartId: string;
  email: string;
  totalCents: number;
  items: OrderItem[];
}

/** Inserts an order in `pending_payment` together with its items. */
export async function createOrder(db: Db, order: NewOrder): Promise<Order> {
  const { rows } = await db.query<OrderRow>(
    `INSERT INTO orders (cart_id, email, status, total_cents)
     VALUES ($1, $2, 'pending_payment', $3)
     RETURNING id, cart_id, email, status, total_cents, created_at`,
    [order.cartId, order.email, order.totalCents],
  );
  const row = rows[0]!;
  for (const item of order.items) {
    await db.query(
      `INSERT INTO order_items (order_id, product_id, seller_id, title, quantity, unit_price_cents)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [row.id, item.productId, item.sellerId, item.title, item.quantity, item.unitPriceCents],
    );
  }
  return toOrder(row, order.items);
}

export async function setOrderStatus(db: Db, orderId: string, status: OrderStatus): Promise<void> {
  await db.query('UPDATE orders SET status = $2 WHERE id = $1', [orderId, status]);
}

async function getOrderItems(db: Db, orderIds: string[]): Promise<Map<string, OrderItem[]>> {
  const byOrder = new Map<string, OrderItem[]>();
  if (orderIds.length === 0) return byOrder;
  const { rows } = await db.query<OrderItemRow>(
    `SELECT order_id, product_id, seller_id, title, quantity, unit_price_cents
       FROM order_items WHERE order_id = ANY($1::uuid[])
      ORDER BY title, product_id`,
    [orderIds],
  );
  for (const row of rows) {
    const list = byOrder.get(row.order_id) ?? [];
    list.push(toOrderItem(row));
    byOrder.set(row.order_id, list);
  }
  return byOrder;
}

export async function getOrder(db: Db, id: string): Promise<Order | null> {
  const { rows } = await db.query<OrderRow>(
    'SELECT id, cart_id, email, status, total_cents, created_at FROM orders WHERE id = $1',
    [id],
  );
  const row = rows[0];
  if (!row) return null;
  const items = await getOrderItems(db, [row.id]);
  return toOrder(row, items.get(row.id) ?? []);
}

/** Most recent orders first. */
export async function listOrders(db: Db, limit: number): Promise<Order[]> {
  const { rows } = await db.query<OrderRow>(
    `SELECT id, cart_id, email, status, total_cents, created_at
       FROM orders ORDER BY created_at DESC, id LIMIT $1`,
    [limit],
  );
  const items = await getOrderItems(db, rows.map((r) => r.id));
  return rows.map((row) => toOrder(row, items.get(row.id) ?? []));
}

export interface NewPayment {
  orderId: string;
  status: PaymentStatus;
  amountCents: number;
  providerRef: string;
}

export async function createPayment(db: Db, payment: NewPayment): Promise<Payment> {
  const { rows } = await db.query<PaymentRow>(
    `INSERT INTO payments (order_id, status, amount_cents, provider_ref)
     VALUES ($1, $2, $3, $4)
     RETURNING id, order_id, status, amount_cents, provider_ref, created_at`,
    [payment.orderId, payment.status, payment.amountCents, payment.providerRef],
  );
  return toPayment(rows[0]!);
}
