import { readdir, readFile } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createPool, withTransaction, type Pool } from './pool.js';

export const MIGRATIONS_DIR = fileURLToPath(new URL('../../db/migrations/', import.meta.url));

// Serializes concurrent migrators (e.g. parallel test workers).
const LOCK_KEY = 727274;

/** Applies pending `db/migrations/*.sql` files in filename order. Safe to run repeatedly. */
export async function migrate(pool: Pool): Promise<void> {
  await withTransaction(pool, async (client) => {
    await client.query(`SELECT pg_advisory_xact_lock(${LOCK_KEY})`);
    await client.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        name       text PRIMARY KEY,
        applied_at timestamptz NOT NULL DEFAULT now()
      )
    `);
  });

  const files = (await readdir(MIGRATIONS_DIR)).filter((f) => f.endsWith('.sql')).sort();

  for (const name of files) {
    const sql = await readFile(MIGRATIONS_DIR + name, 'utf8');
    await withTransaction(pool, async (client) => {
      await client.query(`SELECT pg_advisory_xact_lock(${LOCK_KEY})`);
      const done = await client.query('SELECT 1 FROM schema_migrations WHERE name = $1', [name]);
      if (done.rowCount) return;
      await client.query(sql);
      await client.query('INSERT INTO schema_migrations (name) VALUES ($1)', [name]);
      console.log(`migrate: applied ${name}`);
    });
  }
}

export function isMain(metaUrl: string): boolean {
  const entry = process.argv[1];
  return !!entry && metaUrl === pathToFileURL(entry).href;
}

if (isMain(import.meta.url)) {
  const pool = createPool();
  try {
    await migrate(pool);
    console.log('migrate: up to date');
  } catch (err) {
    console.error(err);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}
