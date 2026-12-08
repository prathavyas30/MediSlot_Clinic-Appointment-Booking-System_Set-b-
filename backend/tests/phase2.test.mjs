import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import express from 'express';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { MongoMemoryServer } from 'mongodb-memory-server';
import { connectDB } from '../src/config/db.js';
import { User } from '../src/models/User.js';
import { Doctor } from '../src/models/Doctor.js';
import { Appointment } from '../src/models/Appointment.js';
import authRoutes from '../src/routes/authRoutes.js';
import { requestLogger } from '../src/middleware/requestLogger.js';
import { authGuard } from '../src/middleware/authGuard.js';
import { authorize } from '../src/middleware/authorize.js';
import { errorHandler, notFoundHandler } from '../src/middleware/errorHandler.js';
import { runSeed } from '../src/seed/seedData.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../.env') });

let mongod;
let server;
let baseUrl;
let patientToken;
let doctorToken;

test.before(async () => {
  if (!process.env.MONGO_URI) {
    mongod = await MongoMemoryServer.create();
    process.env.MONGO_URI = mongod.getUri();
  }
  if (!process.env.JWT_SECRET) {
    process.env.JWT_SECRET = 'phase2-test-ephemeral-secret';
  }
  if (!process.env.JWT_EXPIRES_IN) {
    process.env.JWT_EXPIRES_IN = '1h';
  }

  await connectDB();
  await Appointment.syncIndexes();
  await User.syncIndexes();
  await Doctor.syncIndexes();

  // Build an Express instance using the real middleware & authRoutes plus test probes for authGuard/authorize
  const testApp = express();
  testApp.use(express.json());
  testApp.use(requestLogger);
  testApp.use('/api/v1/auth', authRoutes);
  testApp.get('/_test/protected-any', authGuard, (req, res) => {
    res.status(200).json({ success: true, user: req.user });
  });
  testApp.get('/_test/protected-doctor', authGuard, authorize('doctor'), (req, res) => {
    res.status(200).json({ success: true, role: req.user.role });
  });
  testApp.get('/_test/boom', (_req, _res, next) => {
    next(new Error('Sensitive internal failure details'));
  });
  testApp.use(notFoundHandler);
  testApp.use(errorHandler);

  await new Promise((resolve) => {
    server = http.createServer(testApp);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      baseUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });
});

test.after(async () => {
  await User.deleteOne({ email: 'phase2.test.patient@medislot.org' });
  await Appointment.deleteMany({ appointmentNo: { $regex: /^MS-TEST-/ } });
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await mongoose.disconnect();
  if (mongod) {
    await mongod.stop();
  }
});

test('1. Seed script seeds >= 3 doctors including 1 unavailable doctor and is repeatable', async () => {
  await runSeed();
  const secondRun = await runSeed();
  assert.equal(secondRun.usersCreated, 0);
  assert.equal(secondRun.doctorsCreated, 0);

  const doctors = await Doctor.find().populate('userId');
  assert.ok(doctors.length >= 3, `Expected >= 3 doctors, got ${doctors.length}`);
  assert.ok(
    doctors.some((d) => d.isAvailable === false),
    'Expected at least one unavailable doctor'
  );
  for (const doc of doctors) {
    assert.ok(doc.specialization, 'Doctor must have specialization field');
    assert.ok(doc.consultationFee >= 100 && doc.consultationFee <= 5000);
    assert.equal(doc.userId.role, 'doctor');
  }
});

test('2. Patient registration validates input, ignores client role, hashes password, and hides hash', async () => {
  const badRes = await fetch(`${baseUrl}/api/v1/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'A',
      email: 'not-an-email',
      password: '123',
      phone: '12345',
    }),
  });
  assert.equal(badRes.status, 400);

  await User.deleteOne({ email: 'phase2.test.patient@medislot.org' });

  const res = await fetch(`${baseUrl}/api/v1/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Phase Two Patient',
      email: 'PHASE2.TEST.PATIENT@medislot.org',
      password: 'secretPass123',
      phone: '9876543210',
      role: 'admin', // Must be ignored
    }),
  });
  const body = await res.json();
  assert.equal(res.status, 201);
  assert.equal(body.success, true);
  assert.equal(body.user.role, 'patient');
  assert.equal(body.user.email, 'phase2.test.patient@medislot.org');
  assert.equal(body.user.password, undefined);
  assert.ok(body.token);

  const decoded = jwt.verify(body.token, process.env.JWT_SECRET);
  assert.equal(decoded.role, 'patient');
  assert.equal(decoded.exp - decoded.iat, 3600);

  // Confirm DB stored hashed password, not plaintext
  const dbUser = await User.findOne({ email: 'phase2.test.patient@medislot.org' }).select('+password');
  assert.notEqual(dbUser.password, 'secretPass123');
  assert.ok(dbUser.password.startsWith('$2'));

  patientToken = body.token;
});

test('3. Login succeeds with valid password, rejects wrong password with 401, and never exposes password hash', async () => {
  const wrongRes = await fetch(`${baseUrl}/api/v1/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: 'phase2.test.patient@medislot.org',
      password: 'wrongPassword',
    }),
  });
  assert.equal(wrongRes.status, 401);

  const okRes = await fetch(`${baseUrl}/api/v1/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: 'phase2.test.patient@medislot.org',
      password: 'secretPass123',
    }),
  });
  const okBody = await okRes.json();
  assert.equal(okRes.status, 200);
  assert.equal(okBody.user.password, undefined);
  assert.ok(okBody.token);

  // Login as seeded doctor
  const docRes = await fetch(`${baseUrl}/api/v1/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: 'dr.sharma@medislot.org',
      password: 'doctorPass2026',
    }),
  });
  const docBody = await docRes.json();
  assert.equal(docRes.status, 200);
  assert.equal(docBody.user.role, 'doctor');
  assert.equal(docBody.user.password, undefined);
  doctorToken = docBody.token;
});

test('4. authGuard rejects missing/invalid tokens (401) and authorize enforces roles (403 vs 200)', async () => {
  const noAuth = await fetch(`${baseUrl}/_test/protected-any`);
  assert.equal(noAuth.status, 401);

  const badAuth = await fetch(`${baseUrl}/_test/protected-any`, {
    headers: { Authorization: 'Bearer invalid.jwt.token' },
  });
  assert.equal(badAuth.status, 401);

  const patientOnAny = await fetch(`${baseUrl}/_test/protected-any`, {
    headers: { Authorization: `Bearer ${patientToken}` },
  });
  assert.equal(patientOnAny.status, 200);

  const patientOnDoctor = await fetch(`${baseUrl}/_test/protected-doctor`, {
    headers: { Authorization: `Bearer ${patientToken}` },
  });
  assert.equal(patientOnDoctor.status, 403);

  const doctorOnDoctor = await fetch(`${baseUrl}/_test/protected-doctor`, {
    headers: { Authorization: `Bearer ${doctorToken}` },
  });
  assert.equal(doctorOnDoctor.status, 200);
});

test('5. Appointment partial unique index blocks concurrent double booking and frees cancelled slots', async () => {
  const patient = await User.findOne({ email: 'phase2.test.patient@medislot.org' });
  const doctor = await Doctor.findOne({ isAvailable: true });
  const testDate = '2099-12-31';
  const slot = '09:00';

  await Appointment.deleteMany({ appointmentNo: { $regex: /^MS-TEST-/ } });

  const first = await Appointment.create({
    appointmentNo: 'MS-TEST-1',
    patientId: patient._id,
    doctorId: doctor._id,
    date: testDate,
    timeSlot: slot,
    visitType: 'in-person',
    fee: doctor.consultationFee,
    status: 'booked',
    isActive: true,
  });

  await assert.rejects(
    () =>
      Appointment.create({
        appointmentNo: 'MS-TEST-2',
        patientId: patient._id,
        doctorId: doctor._id,
        date: testDate,
        timeSlot: slot,
        visitType: 'video',
        fee: Math.round(doctor.consultationFee * 0.8),
        status: 'booked',
        isActive: true,
      }),
    (err) => err.code === 11000
  );

  first.status = 'cancelled';
  first.isActive = false;
  await first.save();

  const rebooked = await Appointment.create({
    appointmentNo: 'MS-TEST-3',
    patientId: patient._id,
    doctorId: doctor._id,
    date: testDate,
    timeSlot: slot,
    visitType: 'video',
    fee: Math.round(doctor.consultationFee * 0.8),
    status: 'booked',
    isActive: true,
  });
  assert.equal(rebooked.status, 'booked');
});

test('6. Centralized errorHandler never leaks stack traces or internal details', async () => {
  const res = await fetch(`${baseUrl}/_test/boom`);
  const body = await res.json();
  assert.equal(res.status, 500);
  assert.equal(body.success, false);
  assert.equal(body.message, 'Internal server error');
  assert.equal(body.stack, undefined);
});
