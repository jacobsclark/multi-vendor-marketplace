import { createPool, withTransaction, type Pool } from './pool.js';
import { isMain, migrate } from './migrate.js';

// Deterministic fake data. Ids are fixed so tests can refer to them:
//   seller n (1..6):   5e11e700-0000-4000-8000-00000000000n
//   product n (1..60): 9a0d0000-0000-4000-8000-0000000000NN  (NN zero-padded)
// Product n belongs to seller ceil(n / 10). Product 60 is the newest.

export const sellerId = (n: number): string => `5e11e700-0000-4000-8000-${String(n).padStart(12, '0')}`;
export const productId = (n: number): string => `9a0d0000-0000-4000-8000-${String(n).padStart(12, '0')}`;

/** Products with stock 0 (still active). */
export const OUT_OF_STOCK_PRODUCTS = [7, 23, 41] as const;
/** Products with active = false (hidden from listings). */
export const INACTIVE_PRODUCTS = [15, 52] as const;

const SELLERS = [
  { slug: 'acorn-and-anvil', name: 'Acorn & Anvil Workshop', description: 'Hand-finished wooden goods and small metal hardware.', nouns: ['Cutting Board', 'Spoon Set', 'Coat Hook', 'Bookend', 'Serving Tray'] },
  { slug: 'blue-heron-ceramics', name: 'Blue Heron Ceramics', description: 'Wheel-thrown stoneware in glazes named after weather.', nouns: ['Mug', 'Bowl', 'Planter', 'Vase', 'Plate'] },
  { slug: 'copperleaf-candles', name: 'Copperleaf Candle Co.', description: 'Small-batch soy candles and wax melts.', nouns: ['Candle', 'Wax Melt', 'Tin Candle', 'Pillar', 'Tealight Pack'] },
  { slug: 'driftwood-paper', name: 'Driftwood Paper Goods', description: 'Notebooks, cards and stationery printed in tiny runs.', nouns: ['Notebook', 'Greeting Card', 'Sticker Sheet', 'Planner', 'Postcard Set'] },
  { slug: 'evergreen-knits', name: 'Evergreen Knits', description: 'Cozy knitted accessories in muted colours.', nouns: ['Scarf', 'Beanie', 'Mittens', 'Blanket', 'Tea Cosy'] },
  { slug: 'foxglove-tea-house', name: 'Foxglove Tea House', description: 'Loose-leaf blends and brewing accessories.', nouns: ['Tea Blend', 'Infuser', 'Tea Tin', 'Sampler', 'Teapot'] },
] as const;

const ADJECTIVES = ['Misty', 'Sunny', 'Rustic', 'Tiny', 'Classic', 'Midnight', 'Meadow', 'Harbor', 'Autumn', 'Pebble'] as const;

/** mulberry32: small seeded PRNG so prices/stock are stable across runs. */
function prng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const BASE_TIME = Date.UTC(2026, 0, 1); // products/sellers get fixed, increasing timestamps

export interface SeedProduct {
  id: string;
  sellerId: string;
  title: string;
  description: string;
  priceCents: number;
  stock: number;
  active: boolean;
  createdAt: string;
}

export function buildSeedProducts(): SeedProduct[] {
  const rand = prng(20260101);
  const out: SeedProduct[] = [];
  for (let n = 1; n <= 60; n++) {
    const s = Math.ceil(n / 10);
    const seller = SELLERS[s - 1]!;
    const i = (n - 1) % 10;
    const title = `${ADJECTIVES[i]!} ${seller.nouns[i % 5]!}`;
    const priceCents = 299 + Math.floor(rand() * 200) * 50 - 1; // 298..10248, ends in 48/98
    let stock = Math.floor(rand() * 51); // 0..50
    if ((OUT_OF_STOCK_PRODUCTS as readonly number[]).includes(n)) stock = 0;
    else if (stock === 0) stock = 5;
    out.push({
      id: productId(n),
      sellerId: sellerId(s),
      title,
      description: `A ${title.toLowerCase()} from ${seller.name}. Sample product #${n}.`,
      priceCents,
      stock,
      active: !(INACTIVE_PRODUCTS as readonly number[]).includes(n),
      createdAt: new Date(BASE_TIME + n * 60_000).toISOString(),
    });
  }
  return out;
}

/** Wipes all data tables and inserts the deterministic fixture set. */
export async function seed(pool: Pool): Promise<void> {
  const products = buildSeedProducts();
  await withTransaction(pool, async (client) => {
    await client.query(
      'TRUNCATE payments, order_items, orders, cart_items, carts, products, sellers RESTART IDENTITY CASCADE',
    );
    for (const [idx, s] of SELLERS.entries()) {
      await client.query(
        'INSERT INTO sellers (id, slug, name, description, created_at) VALUES ($1, $2, $3, $4, $5)',
        [sellerId(idx + 1), s.slug, s.name, s.description, new Date(BASE_TIME - (6 - idx) * 3_600_000).toISOString()],
      );
    }
    for (const p of products) {
      await client.query(
        `INSERT INTO products (id, seller_id, title, description, price_cents, currency, stock, image_url, active, created_at)
         VALUES ($1, $2, $3, $4, $5, 'USD', $6, NULL, $7, $8)`,
        [p.id, p.sellerId, p.title, p.description, p.priceCents, p.stock, p.active, p.createdAt],
      );
    }
  });
}

if (isMain(import.meta.url)) {
  const pool = createPool();
  try {
    await migrate(pool);
    await seed(pool);
    console.log('seed: inserted 6 sellers, 60 products');
  } catch (err) {
    console.error(err);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}
