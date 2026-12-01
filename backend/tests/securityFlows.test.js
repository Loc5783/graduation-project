import { describe, it, expect, beforeAll, afterAll, beforeEach, afterEach, vi } from 'vitest';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import request from 'supertest';
import nodemailer from 'nodemailer';
import { createApp } from '../src/app.js';
import User from '../src/models/User.js';
import SecurityChallenge from '../src/models/SecurityChallenge.js';
import { AuthAttempt } from '../src/middleware/accountRateLimit.js';
import { consumeChallenge, digestCode, issueChallenge } from '../src/services/securityChallenge.js';

const origin = 'http://localhost:5173';
const secret = 'security-test-only-secret-with-more-than-32-characters';
let app, user, sent, transport;
const oldEnv = { ...process.env };
const post = (agent, url, body) => agent.post(url).set('Origin', origin).send(body);

beforeAll(async () => {
  process.env.SESSION_SECRET = secret;
  process.env.SMTP_USER = 'test@example.test';
  process.env.SMTP_APP_PASSWORD = 'test-only';
  process.env.SMTP_FROM = 'test@example.test';
  await mongoose.connect('mongodb://127.0.0.1:27017/smart_home_security_test');
  app = await createApp({ sessionSecret: secret });
});
beforeEach(async () => {
  if (mongoose.connection.name !== 'smart_home_security_test') throw new Error('Wrong database');
  await Promise.all([User.deleteMany({}), SecurityChallenge.deleteMany({}), AuthAttempt.deleteMany({})]);
  sent = [];
  transport = vi.spyOn(nodemailer, 'createTransport').mockReturnValue({ sendMail: async mail => { sent.push(mail); return {}; } });
  user = await User.create({ name: 'Security Test', email: 'security@example.test', passwordHash: await bcrypt.hash('Original123!', 10), emailVerifiedAt: new Date() });
});
afterEach(() => vi.restoreAllMocks());
afterAll(async () => {
  await app?.locals.sessionStore.close();
  await mongoose.disconnect();
  process.env = oldEnv;
});

describe('Security flow integration with MongoDB', () => {
  it('enables 2FA only after password and email proof and revokes old sessions', async () => {
    const agent = request.agent(app);
    await post(agent, '/api/auth/login', { email: user.email, password: 'Original123!' });
    expect((await post(agent, '/api/account/security/request', { enabled: true, password: 'wrong' })).status).toBe(401);
    const result = await post(agent, '/api/account/security/request', { enabled: true, password: 'Original123!' });
    expect(result.status).toBe(200);
    expect((await User.findById(user._id)).twoFactorEnabled).toBe(false);
    const confirmed = await post(agent, '/api/account/security/confirm', { enabled: true, challengeId: result.body.data.challengeId, code: sent[0].text.match(/\d{6}/)[0] });
    expect(confirmed.status).toBe(200);
    expect((await User.findById(user._id)).twoFactorEnabled).toBe(true);
    expect((await agent.get('/api/auth/me')).status).toBe(401);
  });
  it('enforces the shared account budget across separate clients', async () => {
    for (let i = 0; i < 15; i++) {
      expect((await post(request(app), '/api/auth/login', { email: 'missing@example.test', password: 'wrong' })).status).toBe(401);
    }
    expect((await post(request(app), '/api/auth/login', { email: 'missing@example.test', password: 'wrong' })).status).toBe(429);
  });
  it('requires the emailed second step and rejects replay', async () => {
    await User.updateOne({ _id: user._id }, { $set: { twoFactorEnabled: true } });
    const agent = request.agent(app);
    const login = await post(agent, '/api/auth/login', { email: user.email, password: 'Original123!' });
    expect(login.status).toBe(202);
    expect((await agent.get('/api/auth/me')).status).toBe(401);
    const body = { challengeId: login.body.data.challengeId, code: sent[0].text.match(/\d{6}/)[0] };
    expect((await post(agent, '/api/auth/verify-login', body)).status).toBe(200);
    expect((await agent.get('/api/auth/me')).status).toBe(200);
    expect((await post(agent, '/api/auth/verify-login', body)).status).toBe(400);
    transport.mockRestore();
  });
  it('limits concurrent attempts and consumes a valid code only once', async () => {
    const id = 'a'.repeat(64);
    await SecurityChallenge.create({ _id: id, userId: user._id, purpose: 'reset', authVersion: 0, hash: digestCode(id, '123456'), expiresAt: new Date(Date.now() + 60000) });
    await Promise.all(Array.from({ length: 12 }, () => consumeChallenge(id, '000000', 'reset')));
    expect((await SecurityChallenge.findById(id)).attempts).toBe(5);
    expect(await consumeChallenge(id, '123456', 'reset')).toBeNull();
    await SecurityChallenge.updateOne({ _id: id }, { $set: { attempts: 0 } });
    const winners = await Promise.all(Array.from({ length: 4 }, () => consumeChallenge(id, '123456', 'reset')));
    expect(winners.filter(Boolean)).toHaveLength(1);
    transport.mockRestore();
  });
  it('rejects expired codes and challenges from a different purpose', async () => {
    const issued = await issueChallenge(user, 'reset');
    const code = sent[0].text.match(/\d{6}/)[0];
    expect(await consumeChallenge(issued.challengeId, code, 'login')).toBeNull();
    await SecurityChallenge.updateOne({ _id: issued.challengeId }, { $set: { expiresAt: new Date(0) } });
    expect(await consumeChallenge(issued.challengeId, code, 'reset')).toBeNull();
    transport.mockRestore();
  });
  it('resets password and revokes an already authenticated session', async () => {
    const agent = request.agent(app);
    await post(agent, '/api/auth/login', { email: user.email, password: 'Original123!' });
    const reset = await post(request(app), '/api/auth/forgot-password', { email: user.email });
    const result = await post(request(app), '/api/auth/reset-password', { challengeId: reset.body.data.challengeId, code: sent[0].text.match(/\d{6}/)[0], newPassword: 'ChangedPassword123!' });
    expect(result.status).toBe(200);
    expect((await agent.get('/api/auth/me')).status).toBe(401);
    expect(await bcrypt.compare('ChangedPassword123!', (await User.findById(user._id)).passwordHash)).toBe(true);
    transport.mockRestore();
  });
  it('expires idle sessions on the server without a client logout', async () => {
    const agent = request.agent(app);
    await post(agent, '/api/auth/login', { email: user.email, password: 'Original123!' });
    const collection = mongoose.connection.db.collection('sessions');
    const sessions = await collection.find({}).toArray();
    const row = sessions.find(x => JSON.parse(x.session).userId === String(user._id));
    const data = JSON.parse(row.session);
    data.lastUserActivityAt = Date.now() - 31 * 60000;
    await collection.updateOne({ _id: row._id }, { $set: { session: JSON.stringify(data) } });
    const res = await agent.get('/api/auth/me');
    expect(res.status).toBe(401);
    expect(res.body.code).toBe('SESSION_IDLE');
    transport.mockRestore();
  });
});
