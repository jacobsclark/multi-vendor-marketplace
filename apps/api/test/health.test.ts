import { describe, expect, it } from 'vitest';
import { setupApp } from './helpers.js';

const ctx = setupApp();

describe('GET /api/health', () => {
  it('returns ok', async () => {
    const res = await ctx.app.inject({ method: 'GET', url: '/api/health' });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ ok: true });
  });
});
