import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MongoMemoryServer } from 'mongodb-memory-server';

import { connectDB } from '../src/config/db.js';
import { Doctor } from '../src/models/Doctor.js';
import { User } from '../src/models/User.js';
import { runSeed } from '../src/seed/seedData.js';
import { DOCTORS_CACHE_KEY, delCache } from '../src/utils/cache.js';
import appointmentEvents from '../src/events/appointmentEvents.js';
import app from '../src/app.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../.env') });

let mongod;
let server;
let baseUrl;
let doctorToken;
let doctorId;

test.before(async () => {
  if (!process.env.MONGO_URI) {
    mongod = await MongoMemoryServer.create();
    process.env.MONGO_URI = mongod.getUri();
  }
  if (!process.env.JWT_SECRET) {
    process.env.JWT_SECRET = 'phase5-test-ephemeral-secret';
  }
  if (!process.env.JWT_EXPIRES_IN) {
    process.env.JWT_EXPIRES_IN = '1h';
  }

  await connectDB();
  await User.syncIndexes();
  await Doctor.syncIndexes();
  await runSeed();
  delCache(DOCTORS_CACHE_KEY);

  await new Promise((resolve) => {
    server = http.createServer(app);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      baseUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });

  const loginRes = await fetch(`${baseUrl}/api/v1/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: 'dr.sharma@medislot.org',
      password: 'doctorPass2026',
    }),
  });
  const loginBody = await loginRes.json();
  assert.equal(loginRes.status, 200);
  assert.ok(loginBody.user.doctorId, 'Expected doctorId returned on doctor login');
  doctorToken = loginBody.token;
  doctorId = loginBody.user.doctorId;
});

test.after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await mongoose.disconnect();
  if (mongod) {
    await mongod.stop();
  }
});

test('1. 6 consecutive GET /api/v1/doctors + PATCH invalidation + 2 follow-up GETs measure MISS vs HIT timings', async () => {
  const results = [];

  for (let i = 1; i <= 6; i += 1) {
    const start = performance.now();
    const res = await fetch(`${baseUrl}/api/v1/doctors`);
    await res.json();
    const elapsedMs = Number((performance.now() - start).toFixed(2));
    const cacheHeader = res.headers.get('x-cache');
    assert.equal(res.status, 200);
    assert.equal(cacheHeader, i === 1 ? 'MISS' : 'HIT');
    results.push({ request: `Req ${i}`, cache: cacheHeader, ms: elapsedMs });
  }

  // Invalidate cache via doctor availability PATCH
  const patchRes = await fetch(`${baseUrl}/api/v1/doctors/${doctorId}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${doctorToken}`,
    },
    body: JSON.stringify({ isAvailable: false }),
  });
  assert.equal(patchRes.status, 200);

  // Req 7 after invalidation -> MISS
  const s7 = performance.now();
  const r7 = await fetch(`${baseUrl}/api/v1/doctors`);
  await r7.json();
  const ms7 = Number((performance.now() - s7).toFixed(2));
  assert.equal(r7.headers.get('x-cache'), 'MISS');
  results.push({ request: 'Req 7 (post-PATCH)', cache: 'MISS', ms: ms7 });

  // Req 8 -> HIT
  const s8 = performance.now();
  const r8 = await fetch(`${baseUrl}/api/v1/doctors`);
  await r8.json();
  const ms8 = Number((performance.now() - s8).toFixed(2));
  assert.equal(r8.headers.get('x-cache'), 'HIT');
  results.push({ request: 'Req 8 (post-PATCH)', cache: 'HIT', ms: ms8 });

  // Restore availability
  await fetch(`${baseUrl}/api/v1/doctors/${doctorId}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${doctorToken}`,
    },
    body: JSON.stringify({ isAvailable: true }),
  });

  const misses = results.filter((r) => r.cache === 'MISS');
  const hits = results.filter((r) => r.cache === 'HIT');
  const avgMiss = Number(
    (misses.reduce((acc, r) => acc + r.ms, 0) / misses.length).toFixed(2)
  );
  const avgHit = Number(
    (hits.reduce((acc, r) => acc + r.ms, 0) / hits.length).toFixed(2)
  );
  const diff = Number((avgMiss - avgHit).toFixed(2));

  console.log(
    '[CACHE_METRICS]',
    JSON.stringify({ results, avgMiss, avgHit, diff })
  );
});

test('2. Reminder listener catches malformed payload errors without crashing server', async () => {
  appointmentEvents.emit('appointment-booked', {});
  await new Promise((resolve) => setTimeout(resolve, 2150));
  const res = await fetch(`${baseUrl}/api/v1/doctors`);
  assert.equal(res.status, 200);
});
