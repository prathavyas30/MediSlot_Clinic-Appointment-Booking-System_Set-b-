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
import {
  DOCTORS_CACHE_KEY,
  DOCTORS_CACHE_TTL_SECONDS,
  appCache,
  delCache,
} from '../src/utils/cache.js';
import app from '../src/app.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../.env') });

let mongod;
let server;
let baseUrl;
let patientToken;
let doctorSharmaToken;
let doctorSharmaId;
let doctorVanceId;

test.before(async () => {
  if (!process.env.MONGO_URI) {
    mongod = await MongoMemoryServer.create();
    process.env.MONGO_URI = mongod.getUri();
  }
  if (!process.env.JWT_SECRET) {
    process.env.JWT_SECRET = 'phase3-test-ephemeral-secret';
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

  // Obtain tokens for patient and Dr. Sharma
  const patientRes = await fetch(`${baseUrl}/api/v1/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: 'maya.lin@medislot.org',
      password: 'clinicPass2026',
    }),
  });
  const patientBody = await patientRes.json();
  patientToken = patientBody.token;

  const docRes = await fetch(`${baseUrl}/api/v1/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: 'dr.sharma@medislot.org',
      password: 'doctorPass2026',
    }),
  });
  const docBody = await docRes.json();
  doctorSharmaToken = docBody.token;

  const sharmaDoc = await Doctor.findOne({ name: 'Dr. Ananya Sharma' });
  const vanceDoc = await Doctor.findOne({ name: 'Dr. Marcus Vance' });
  doctorSharmaId = sharmaDoc._id.toString();
  doctorVanceId = vanceDoc._id.toString();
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

test('1. Cache configuration uses stdTTL=60 and key="doctors:all"', () => {
  assert.equal(DOCTORS_CACHE_TTL_SECONDS, 60);
  assert.equal(DOCTORS_CACHE_KEY, 'doctors:all');
  assert.equal(appCache.options.stdTTL, 60);
});

test('2. First GET /api/v1/doctors returns public doctors with X-Cache: MISS and hides sensitive user fields', async () => {
  const res = await fetch(`${baseUrl}/api/v1/doctors`);
  const body = await res.json();

  assert.equal(res.status, 200);
  assert.equal(res.headers.get('x-cache'), 'MISS');
  assert.equal(body.success, true);
  assert.ok(Array.isArray(body.data) && body.data.length >= 3);

  for (const doc of body.data) {
    assert.ok(doc._id);
    assert.ok(doc.name);
    assert.ok(doc.specialization);
    assert.ok(typeof doc.consultationFee === 'number');
    assert.ok(typeof doc.isAvailable === 'boolean');
    assert.equal(doc.password, undefined);
    assert.equal(doc.userId, undefined);
    assert.equal(doc.email, undefined);
  }

  const ttlTimestamp = appCache.getTtl(DOCTORS_CACHE_KEY);
  assert.ok(ttlTimestamp, 'Expected doctors:all key to have a TTL timestamp');
  const remainingMs = ttlTimestamp - Date.now();
  assert.ok(remainingMs > 55000 && remainingMs <= 60500, `Unexpected TTL remaining: ${remainingMs}ms`);
});

test('3. Second and subsequent GET /api/v1/doctors return X-Cache: HIT while valid', async () => {
  const res2 = await fetch(`${baseUrl}/api/v1/doctors`);
  const body2 = await res2.json();
  assert.equal(res2.status, 200);
  assert.equal(res2.headers.get('x-cache'), 'HIT');
  assert.ok(body2.data.length >= 3);

  const res3 = await fetch(`${baseUrl}/api/v1/doctors`);
  assert.equal(res3.status, 200);
  assert.equal(res3.headers.get('x-cache'), 'HIT');
});

test('4. PATCH /api/v1/doctors/:id enforces 401, 403, 400, and 404 error handling', async () => {
  // 401 missing JWT
  const noAuth = await fetch(`${baseUrl}/api/v1/doctors/${doctorSharmaId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ isAvailable: false }),
  });
  assert.equal(noAuth.status, 401);

  // 403 patient role
  const patientAttempt = await fetch(`${baseUrl}/api/v1/doctors/${doctorSharmaId}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${patientToken}`,
    },
    body: JSON.stringify({ isAvailable: false }),
  });
  assert.equal(patientAttempt.status, 403);

  // 400 invalid ObjectId
  const invalidId = await fetch(`${baseUrl}/api/v1/doctors/not-a-valid-id`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${doctorSharmaToken}`,
    },
    body: JSON.stringify({ isAvailable: false }),
  });
  assert.equal(invalidId.status, 400);

  // 400 invalid request body
  const invalidBody = await fetch(`${baseUrl}/api/v1/doctors/${doctorSharmaId}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${doctorSharmaToken}`,
    },
    body: JSON.stringify({ isAvailable: 'yes' }),
  });
  assert.equal(invalidBody.status, 400);

  // 404 non-existent doctor ID
  const fakeId = new mongoose.Types.ObjectId().toString();
  const notFound = await fetch(`${baseUrl}/api/v1/doctors/${fakeId}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${doctorSharmaToken}`,
    },
    body: JSON.stringify({ isAvailable: false }),
  });
  assert.equal(notFound.status, 404);

  // 403 doctor attempting to modify another doctor's availability
  const otherDoctorAttempt = await fetch(`${baseUrl}/api/v1/doctors/${doctorVanceId}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${doctorSharmaToken}`,
    },
    body: JSON.stringify({ isAvailable: false }),
  });
  assert.equal(otherDoctorAttempt.status, 403);
});

test('5. Doctor toggles own availability, invalidates doctors:all, and next GET returns X-Cache: MISS then HIT', async () => {
  const patchFalse = await fetch(`${baseUrl}/api/v1/doctors/${doctorSharmaId}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${doctorSharmaToken}`,
    },
    body: JSON.stringify({ isAvailable: false }),
  });
  const patchBody = await patchFalse.json();
  assert.equal(patchFalse.status, 200);
  assert.equal(patchBody.success, true);
  assert.equal(patchBody.data.isAvailable, false);
  assert.equal(patchBody.data.userId, undefined);
  assert.equal(appCache.get(DOCTORS_CACHE_KEY), undefined);

  // Next GET must be MISS with updated availability
  const afterUpdateGet = await fetch(`${baseUrl}/api/v1/doctors`);
  const afterBody = await afterUpdateGet.json();
  assert.equal(afterUpdateGet.status, 200);
  assert.equal(afterUpdateGet.headers.get('x-cache'), 'MISS');
  const updatedSharma = afterBody.data.find((d) => d._id === doctorSharmaId);
  assert.equal(updatedSharma.isAvailable, false);

  // Immediate follow-up GET must be HIT
  const cachedAgain = await fetch(`${baseUrl}/api/v1/doctors`);
  assert.equal(cachedAgain.status, 200);
  assert.equal(cachedAgain.headers.get('x-cache'), 'HIT');

  // Toggle back to true
  const patchTrue = await fetch(`${baseUrl}/api/v1/doctors/${doctorSharmaId}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${doctorSharmaToken}`,
    },
    body: JSON.stringify({ isAvailable: true }),
  });
  assert.equal(patchTrue.status, 200);
  const restored = await patchTrue.json();
  assert.equal(restored.data.isAvailable, true);
});
