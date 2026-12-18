# Marketplace

Many vendors selling goods, which the customer can add to their basket and purchase with a credit card. All operations are performed against local Postgres. No actual payment gateways, user accounts or customer data; payments are made against a dummy local gateway, and all other data is made up.

Browsing, adding to basket and a simple checkout all work end to end. Missing are: interaction with (a dummy) 3rd party gateway to make payments, receive (signed) webhooks, issue refunds; preventing over-selling of goods; maintaining appropriate ledgers and paying out to vendors; seller and admin areas; and injecting faults. All are items on the [roadmap](docs/ROADMAP.md).

## Layout

```
apps/
  api/                Fastify HTTP API (Node 22, TypeScript, run with tsx)
    db/migrations/    SQL migrations, applied in filename order
    src/db/           pool, migrate, seed, typed queries
    src/payments/     payment stub (no network)
    src/app.ts        builds the Fastify app and registers the /api routes
    test/             Vitest integration tests (real PostgreSQL)
  web/                React + Vite storefront (proxies /api to the API)
packages/
  shared/             Types shared by api and web (the API contract)
e2e/                  Playwright end-to-end tests
docs/
  CONTRACT.md         Database tables, HTTP endpoints, checkout behaviour
  ROADMAP.md          Planned milestones
```

## Requirements

- Node 22 with npm
- PostgreSQL 14 or newer, running locally
- For end-to-end tests: Playwright with Chromium

No other services, no Docker and no internet access are needed once packages are installed.

## Setup

```bash
npm install

cp .env.example .env          # local, fake credentials only

createdb marketplace          # once; or: psql -c 'create database marketplace'

npm run db:migrate            # apply apps/api/db/migrations
npm run db:seed               # 6 sellers, 60 products (truncates first)
```

The API scripts load the repo-root `.env` automatically (Node's `--env-file-if-exists`); variables already set in the shell take precedence. The tests and Playwright read `DATABASE_URL` from the shell, so export it there when running them. The default `DATABASE_URL` is `postgres://postgres:postgres@localhost:5432/marketplace`; change it in `.env` to match your local PostgreSQL.

## Running

In two terminals:

```bash
npm run dev:api    # API on http://localhost:3000 (health check: /api/health)
npm run dev:web    # storefront on http://localhost:5173, proxies /api to port 3000
```

Open http://localhost:5173, browse products or sellers, add items to the cart and check out.

## Tests

```bash
npm test           # API integration tests (Vitest, against DATABASE_URL)
npm run typecheck  # TypeScript across all workspaces
npm run test:e2e   # Playwright end-to-end tests (API and web must be running)
```

Tests will migrate the database specified by `DATABASE_URL` and re-seed it, wiping all existing data, so don't point this at anything important (use a separate one such as `marketplace_test`)! Test files are also run one at a time, since they all operate on the same DB.

## Fake test cards

The payment stub never touches a network. Use any future expiry (for example `12/30`) and any 3-digit CVC.

| Card | Result |
|---|---|
| `TEST_CARDS.approve` (4242 repeated four times) | Authorized: the order becomes `paid`, stock is decremented, the cart is emptied |
| `TEST_CARDS.decline` (4000, then eight zeros, then 0002) | Declined: the order becomes `payment_failed`, HTTP 402, stock unchanged |

Any other card number is declined. The constants are exported as `TEST_CARDS` from `packages/shared`.

Use obviously fake email addresses such as `buyer@example.com`.

## Current limitations

Obviously there are many areas lacking here, which is what the subsequent milestones aim to address.

- **Naive checkout.** Stock levels are read and reduced as part of a single DB transaction, with no locking or other mechanism to 'reserve' goods. So if several customers try to purchase the last item(s) of a particular product simultaneously, it may over-sell. There is no test to detect this.
- **No stock reservation.** No attempt is made to reserve goods when added to the customer's basket. Goods are only 'taken' once payment has been successfully authorized. There is no concept of a reservation which will time out.
- **No idempotency.** No checks to prevent duplicate orders/payments if, say, the customer re-submits a request to `POST /api/checkout`. No idempotency keys are passed.
- **No real payment flow.** Payments are all made immediately, via a local function call returning success or failure. No interaction with an external gateway; no concept of subsequent settlement; no webhooks; no ability to refund; no consideration of gateway timeouts, duplicate or out-of-sequence notifications.
- **No ledger.** No ledgers maintained other than the total value of each order and corresponding payment. In particular no double-entry ledgers showing commission due to the marketplace and amounts due to each vendor, nor any concept of paying out to vendors.
- **No authentication.** No user authentication. Anyone can view all orders via the admin area (`GET /api/admin/orders`), and there is no area for sellers.
- **No load or fault testing.** No facilities to test under load, nor to inject faults.

## License

MIT. See [LICENSE](LICENSE).
