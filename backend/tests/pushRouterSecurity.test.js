import { describe, it, expect } from 'vitest';
import express from 'express';
import request from 'supertest';
import { createPushRouter } from '../src/routes/pushRoutes.js';

/**
 * Hồi quy: trước đây router push dùng một middleware tự chế chỉ kiểm tra `req.user`,
 * trong khi app thật không gán `req.user` trước router => mọi /api/push/* luôn 401.
 * Router mặc định phải dùng requireAuth thật (dựa trên session) và verifyOrigin cho thao tác ghi.
 */
function buildApp(routerOptions, { forgedUser = false } = {}) {
  const app = express();
  app.use(express.json());
  if (forgedUser) {
    // Giả lập một middleware khác gán req.user mà không có phiên hợp lệ:
    // requireAuth thật phải vẫn từ chối vì không có req.session.userId.
    app.use((req, _res, next) => { req.user = { _id: 'forged-user' }; next(); });
  }
  app.use('/api/push', createPushRouter(routerOptions));
  return app;
}

describe('Push router security defaults', () => {
  it('mặc định dùng requireAuth thật: không có phiên => 401 dù req.user đã bị gán', async () => {
    const app = buildApp(undefined, { forgedUser: true });
    const res = await request(app).get('/api/push/incidents');
    expect(res.status).toBe(401);
    expect(res.body.code).toBe('UNAUTHORIZED');
  });

  it('mặc định chặn CSRF trên các thao tác ghi khi Origin lạ hoặc thiếu Origin/Referer', async () => {
    const app = buildApp({ requireAuth: (req, _res, next) => { req.user = { _id: 'u1' }; next(); } });

    const evil = await request(app)
      .post('/api/push/incidents/INC-1/resolve')
      .set('Origin', 'https://evil.example')
      .send();
    expect(evil.status).toBe(403);
    expect(evil.body.code).toBe('FORBIDDEN_ORIGIN');

    for (const call of [
      request(app).post('/api/push/test').send(),
      request(app).post('/api/push/installations').send({ installationId: 'i', pushToken: 't' }),
      request(app).delete('/api/push/installations/inst-1')
    ]) {
      const res = await call;
      expect(res.status).toBe(403);
      expect(res.body.code).toBe('FORBIDDEN_ORIGIN');
    }
  });
});
