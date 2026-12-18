# Roadmap

So currently we have the ability to browse products, add to basket, and check out via a simple local payment function (see the README's "Current limitations"). The following milestones will extend this to a fully functioning marketplace taking payments, and coping with concurrency and various failure modes. Each milestone should be completed, fully tested and code-reviewed, before proceeding to the next, and each has a clear criterion for when it is complete.

All operations continue to be performed locally; the dummy payment gateway will be implemented as a standalone service; all data made up; no real user accounts or external systems.

## Overall success criteria

Measured on a single local machine (about 4 cores), with no external connections:

1. **No overselling.** 2,000 concurrent simulated customers (up to 2 load processes with 1,000 connections each) for about 30 minutes; no product is ever sold beyond its stock, and stock is held only for a short, bounded time.
2. **Latency.** p95 response time under 200 ms for customer-facing requests during that run.
3. **Payments are exactly right.** 10,000+ successful orders with a wide range of injected failures, delays, repeated requests, duplicate and out-of-order notifications and killed processes; never more payments taken than appropriate, and every captured payment eventually matched by an order (or refunded).
4. **The books balance.** Every ledger transaction balances at all times, and the total payable to each seller matches an independent recalculation exactly.
5. **Broad end-to-end coverage.** About 500 Playwright tests across the customer, seller and admin areas, including some on a mobile viewport.
6. All test suites pass with no external connections.

## Milestones

### M1. Simulated external payment processor

Implement the dummy payment gateway as a standalone local service (its own Fastify app, DB schema and port). It would allow creation of a PaymentIntent, subsequent authorization, later capture and settlement, declining, and issuing refunds (full or partial). On each of these events it would notify the main application via webhook (HMAC signed), retrying as appropriate, and optionally delaying, duplicating, reordering etc. The main app would interface to it via suitable client, with appropriate timeouts, in place of the current local function.

Done when: the checkout flow runs against the processor service; webhooks with a bad or missing signature or an old timestamp are rejected; refunds work end to end; the processor has its own test suite; the old stub is removed.

### M2. Idempotency and failure handling

All appropriate operations idempotent, with idempotency keys on checkout and on every call to the gateway, including those initiated by webhooks, so able to cope with duplicate and out-of-order notifications. Implement suitable state transitions on Order and Payment entities, and periodically query the gateway re any Orders in an indeterminate state.

Done when: a test suite replays every checkout and webhook several times, in shuffled order, with the processor or API killed at chosen points, and afterwards there is never a double charge, never a captured payment without an order, and every order is in a final state after reconciliation.

### M3. Stock reservation without overselling

Reserve goods for a short period at some stage prior to authorization. Unreserve if authorization fails, times out, or customer abandons checkout. On capture, mark as sold. Investigate and benchmark various mechanisms, e.g. row locking, `update ... where ...`, separate table of reserved goods.

Done when: a concurrency test with 500 simultaneous purchase attempts for 100 units in total sells exactly 100; expired reservations are released by a sweeper and covered by tests; the full 2,000-customer run (M7) shows zero oversold products.

### M4. Double-entry ledger and seller payouts

Implement an append-only ledger with appropriate accounts, e.g. for total received from customers, amounts settled with gateway, commission due to marketplace, amounts due to each vendor, amounts refunded, amounts paid out. Balanced double-entry transactions made on capture, refund, commission and payout. Periodically pay out amounts due to vendors via the gateway and record accordingly.

Done when: a database-level check rejects any unbalanced transaction; property-style tests over random order/refund/payout sequences show every account balanced and each seller's payable total equal to an independent calculation from orders and refunds, to the cent; a payout run is idempotent.

### M5. Authentication, seller portal and admin portal

Implement user registration and login, with different roles (customer, vendor, admin). Sellers can add and amend their goods and stock levels, view their orders, amount due, amounts paid out, and a suitable 'statement' to reconcile with their records. Admins can view all orders, payments, refunds, ledgers, status of reconciliation, amounts paid out, and initiate refunds.

Done when: every non-public endpoint enforces its role (tested per endpoint); sellers can only see and change their own data; an admin refund flows through the processor and the ledger; Playwright covers the main flows in both portals.

### M6. Load and fault-injection harness

Implement suitable Node.js app(s) to generate load, simulating users browsing and purchasing goods (with a mix of successful and failed payments), and to inject various faults into webhooks, gateway responses, killing/restarting main app and gateway processes. Check various invariants at completion, e.g. stock levels, payments match orders, ledger totals, amounts due to vendors.

Done when: a single command runs a configurable scenario and prints throughput, latency percentiles, error counts and a pass/fail list of invariants; a short version of it runs as part of the normal test suite.

### M7. Performance at 2,000 concurrent customers

Using the load harness, identify and address any performance bottlenecks, adding indexes, altering queries, tuning pool sizes, caching etc. as necessary.

Done when: the 30-minute run with 2,000 concurrent customers reports p95 under 200 ms for customer requests, zero oversold products, zero invariant failures, and at least 10,000 successful orders across the M6 fault scenarios.

### M8. End-to-end coverage and finishing

Extend existing Playwright tests to around 500, covering all areas of customer, seller and admin functionality; including viewing the site as if on a mobile, plus a mobile layout for the storefront; various admin reports; and a 'demo' run.

Done when: about 500 Playwright tests pass reliably (no retries needed) with no external connections, and all API, processor, ledger and load-harness suites pass from a clean checkout following the README.
