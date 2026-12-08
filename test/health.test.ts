import request from 'supertest';
import { afterAll, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { closePool, pool } from '../src/lib/db.js';
import { HttpStatuses } from '../src/lib/http-status.js';

const app = createApp();

afterAll(async () => {
  await closePool();
});

describe('health and readiness', () => {
  it('GET /health returns 200 ok', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(HttpStatuses.OK);
    expect(res.body).toEqual({ status: 'ok' });
  });

  it('GET /ready returns 200 ready against the test database', async () => {
    const res = await request(app).get('/ready');
    expect(res.status).toBe(HttpStatuses.OK);
    expect(res.body).toEqual({ status: 'ready' });
  });

  it('GET /ready returns 503 when the database query fails', async () => {
    const spy = vi
      .spyOn(pool, 'query')
      .mockRejectedValueOnce(new Error('db down'));
    try {
      const res = await request(app).get('/ready');
      expect(res.status).toBe(HttpStatuses.SERVICE_UNAVAILABLE);
      expect(res.body).toEqual({ status: 'unavailable' });
    } finally {
      spy.mockRestore();
    }
  });

  it('unknown route returns 404', async () => {
    const res = await request(app).get('/nope');
    expect(res.status).toBe(HttpStatuses.NOT_FOUND);
    expect(res.body).toEqual({ error: 'Not Found' });
  });

  it('malformed JSON body returns 400 with an error string', async () => {
    const res = await request(app)
      .post('/health')
      .set('Content-Type', 'application/json')
      .send('{bad json');
    expect(res.status).toBe(HttpStatuses.BAD_REQUEST);
    expect(typeof res.body.error).toBe('string');
  });
});
