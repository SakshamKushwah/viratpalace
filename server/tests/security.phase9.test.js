import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET =
  'test-only-phase9-security-jwt-secret-minimum-32-chars';

import app from '../src/app.js';
import { connectDB } from '../src/config/db.js';
import { env } from '../src/config/env.js';

let mongoServer;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await connectDB(mongoServer.getUri());
});

afterAll(async () => {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.connection.dropDatabase();
    await mongoose.connection.close();
  }
  if (mongoServer) {
    await mongoServer.stop();
  }
});

describe('Phase 9 Security Hardening & Compliance Suite', () => {
  it('Emits strict Helmet CSP and HTTP security headers covering Cloudinary and Razorpay only', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.status).toBe(200);

    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-frame-options']).toBe('SAMEORIGIN');

    const csp = res.headers['content-security-policy'] || '';
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain('https://res.cloudinary.com');
    expect(csp).toContain('https://checkout.razorpay.com');
    expect(csp).toContain('https://api.razorpay.com');
  });

  it('Enforces CORS allowlist and rejects untrusted third-party origins', async () => {
    const allowedOrigin = env.CLIENT_URL || 'http://localhost:5173';

    const okCors = await request(app)
      .get('/api/v1/health')
      .set('Origin', allowedOrigin);
    expect(okCors.status).toBe(200);
    expect(okCors.headers['access-control-allow-origin']).toBe(allowedOrigin);
    expect(okCors.headers['access-control-allow-credentials']).toBe('true');

    const evilCors = await request(app)
      .get('/api/v1/health')
      .set('Origin', 'https://malicious-attacker.example');
    expect(evilCors.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('Attaches Draft-7 Rate-Limit headers and blocks unauthenticated admin access cleanly', async () => {
    const healthRes = await request(app).get('/api/v1/health');
    expect(healthRes.headers['ratelimit-policy']).toBeDefined();
    expect(healthRes.headers['ratelimit']).toBeDefined();

    const adminBookings = await request(app).get('/api/v1/bookings');
    expect(adminBookings.status).toBe(401);
    expect(adminBookings.body.error.code).toBe('UNAUTHORIZED');
    expect(adminBookings.body.stack).toBeUndefined();
  });

  it('Strips NoSQL operator ($) and dotted keys from body and query before route validation', async () => {
    const bodyInjection = await request(app)
      .post('/api/v1/auth/login')
      .send({
        email: { $ne: null },
        password: { $gt: '' },
        'user.role': 'owner',
      });
    expect(bodyInjection.status).toBe(400);
    expect(bodyInjection.body.error.code).toBe('VALIDATION_ERROR');

    const queryInjection = await request(app).get(
      '/api/v1/gallery?category[$ne]=Other'
    );
    expect([200, 400]).toContain(queryInjection.status);
    expect(JSON.stringify(queryInjection.body)).not.toContain('$ne');
  });

  it('Never leaks internal secrets or stack traces across health, 404, or env serialization', async () => {
    const health = await request(app).get('/api/v1/health');
    const serializedHealth = JSON.stringify(health.body);
    expect(serializedHealth).not.toContain('MONGO_URI');
    expect(serializedHealth).not.toContain('JWT_SECRET');
    expect(serializedHealth).not.toContain('RAZORPAY_KEY_SECRET');
    expect(serializedHealth).not.toContain('CLOUDINARY_API_SECRET');
    expect(serializedHealth).not.toContain('SMTP_PASSWORD');

    const missing = await request(app).get('/api/v1/unknown-phase9-check');
    expect(missing.status).toBe(404);
    expect(missing.body.stack).toBeUndefined();

    // Redacted env serialization check
    const envSnapshot = JSON.stringify(env);
    if (env.JWT_SECRET) {
      expect(envSnapshot).not.toContain(env.JWT_SECRET);
    }
    if (env.CLOUDINARY_API_SECRET) {
      expect(envSnapshot).not.toContain(env.CLOUDINARY_API_SECRET);
    }
    if (env.SMTP_PASSWORD) {
      expect(envSnapshot).not.toContain(env.SMTP_PASSWORD);
    }
  });
});
