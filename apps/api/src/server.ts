import { buildApp } from './app.js';
import { createPool } from './db/pool.js';

const port = Number(process.env.PORT ?? 3000);
const host = '127.0.0.1';

const pool = createPool();
const app = await buildApp({ pool, logger: true });

let shuttingDown = false;
async function shutdown(signal: string): Promise<void> {
  if (shuttingDown) return;
  shuttingDown = true;
  app.log.info({ signal }, 'shutting down');
  try {
    await app.close();
    await pool.end();
    process.exit(0);
  } catch (err) {
    app.log.error({ err }, 'error during shutdown');
    process.exit(1);
  }
}

process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));

try {
  await app.listen({ port, host });
} catch (err) {
  app.log.error({ err }, 'failed to start server');
  await pool.end();
  process.exit(1);
}
