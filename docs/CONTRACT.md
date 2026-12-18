# Contract (starter version)

This file fixes the shapes every part of the starter repo agrees on. Types live in `packages/shared/src/index.ts`.

## Database (PostgreSQL 14+, `apps/api/db/migrations/*.sql`, applied in filename order)

| Table | Columns |
|---|---|
| `schema_migrations` | `name text primary key`, `applied_at timestamptz` |
| `sellers` | `id uuid pk default gen_random_uuid()`, `slug text unique`, `name text`, `description text`, `created_at timestamptz default now()` |
| `products` | `id uuid pk`, `seller_id uuid fk sellers`, `title text`, `description text`, `price_cents integer > 0`, `currency text default 'USD'`, `stock integer >= 0`, `image_url text null`, `active boolean default true`, `created_at` |
| `carts` | `id uuid pk`, `created_at` |
| `cart_items` | `cart_id uuid fk carts on delete cascade`, `product_id uuid fk products`, `quantity integer > 0`, pk (`cart_id`,`product_id`) |
| `orders` | `id uuid pk`, `cart_id uuid fk carts`, `email text`, `status text check in ('pending_payment','paid','payment_failed')`, `total_cents integer`, `created_at` |
| `order_items` | `order_id uuid fk orders on delete cascade`, `product_id uuid fk products`, `seller_id uuid fk sellers`, `title text`, `quantity integer > 0`, `unit_price_cents integer`, pk (`order_id`,`product_id`) |
| `payments` | `id uuid pk`, `order_id uuid fk orders`, `status text check in ('authorized','declined')`, `amount_cents integer`, `provider_ref text`, `created_at` |

DB code in `apps/api/src/db/`:
- `pool.ts` (given): `createPool(url?)`, `withTransaction(pool, fn)`.
- `migrate.ts`: `export async function migrate(pool: Pool): Promise<void>` (idempotent) and a CLI entry (`npm run db:migrate`).
- `seed.ts`: `export async function seed(pool: Pool): Promise<void>` that truncates and inserts deterministic fake data (6 sellers, 60 products) and a CLI entry (`npm run db:seed`).
- `queries.ts`: typed query functions used by routes (row → shared type mapping).

## HTTP API (Fastify, prefix `/api`, JSON)

Errors always: `{ "error": { "code": ErrorCode, "message": string } }`.

| Method & path | Body / query | 200 response | Errors |
|---|---|---|---|
| `GET /api/health` | | `{ ok: true }` | |
| `GET /api/products` | `?search=&sellerId=&page=1&pageSize=20` (max 100), active only, ordered by `created_at desc, id` | `Paginated<Product>` | 400 |
| `GET /api/products/:id` | | `Product` | 404 |
| `GET /api/sellers` | | `Seller[]` ordered by name | |
| `GET /api/sellers/:slug` | | `SellerWithProducts` | 404 |
| `POST /api/carts` | | `Cart` (201) | |
| `GET /api/carts/:id` | | `Cart` | 404 |
| `PUT /api/carts/:id/items` | `{ productId, quantity }` (0 removes; must not exceed stock) | `Cart` | 400, 404, 409 `out_of_stock` |
| `POST /api/checkout` | `CheckoutRequest` | `CheckoutResponse` (201) | 400, 404, 409 `out_of_stock` / `cart_empty`, 402 `payment_declined` (body still contains the failed order id in message) |
| `GET /api/orders/:id` | | `Order` | 404 |
| `GET /api/admin/orders` | `?limit=50` | `Order[]` newest first | |

## Checkout (deliberately simple in the starter)

In one transaction: lock nothing special, check each item's stock, create the order (`pending_payment`) and items, call the payment stub, then on `authorized` decrement stock and set `paid`; on `declined` set `payment_failed` and leave stock alone. Cart is emptied after a paid order.

Payment stub (`apps/api/src/payments/stub.ts`): `authorize({ amountCents, card }) => { status, providerRef }`. Card `TEST_CARDS.approve` (from `packages/shared`) is authorized, everything else declined. No network.

This is intentionally naive: no stock reservation, no idempotency keys, no webhooks, no ledger. Those are the planned milestones (see docs/ROADMAP.md).

## App wiring

- `apps/api/src/app.ts`: `export async function buildApp(opts: { pool: Pool; logger?: boolean }): Promise<FastifyInstance>` registers all routes. Tests use `app.inject()`.
- `apps/api/src/server.ts`: reads `DATABASE_URL`, `PORT` (default 3000), starts the server.
- Web dev server (Vite, port 5173) proxies `/api` to `http://localhost:3000`.
