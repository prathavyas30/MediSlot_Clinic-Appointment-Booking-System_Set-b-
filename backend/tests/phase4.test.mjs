import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MongoMemoryServer } from 'mongodb-memory-server';

import { connectDB } from '../src/config/db.js';
import { User } from '../src/models/User.js';
import { Doctor } from '../src/models/Doctor.js';
import { Appointment } from '../src/models/Appointment.js';
import { runSeed } from '../src/seed/seedData.js';
import app from '../src/app.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../.env') });

let mongod;
let server;
let baseUrl;

let patientOneToken;
let patientOneId;
let patientTwoToken;
let doctorSharmaToken;
let doctorVanceToken;

let sharmaId;
let vanceId;
let unavailableDoctorId;
let roundingDoctorId;

let inPersonApptId;
let videoApptId;
let progressionApptId;

const capturedLogs = [];
const originalConsoleLog = console.log;

function futureDateStr(daysAhead = 7) {
  const d = new Date(Date.now() + daysAhead * 86400000);
  return d.toISOString().slice(0, 10);
}

test.before(async () => {
  console.log = (...args) => {
    const line = args.map((a) => (typeof a === 'string' ? a : JSON.stringify(a))).join(' ');
    capturedLogs.push({ ts: Date.now(), line });
    originalConsoleLog(...args);
  };

  if (!process.env.MONGO_URI) {
    mongod = await MongoMemoryServer.create();
    process.env.MONGO_URI = mongod.getUri();
  }
  if (!process.env.JWT_SECRET) {
    process.env.JWT_SECRET = 'phase4-test-ephemeral-secret';
  }
  if (!process.env.JWT_EXPIRES_IN) {
    process.env.JWT_EXPIRES_IN = '1h';
  }

  await connectDB();
  await User.syncIndexes();
  await Doctor.syncIndexes();
  await Appointment.syncIndexes();
  await runSeed();

  // Create a doctor with fee 451 to test rounding: Math.round(451 * 0.8) = 361
  let roundingUser = await User.findOne({ email: 'dr.round@medislot.org' });
  if (!roundingUser) {
    roundingUser = await User.create({
      name: 'Dr. Round Tester',
      email: 'dr.round@medislot.org',
      password: 'doctorPass2026',
      phone: '9800011223',
      role: 'doctor',
    });
  }
  let roundingDoc = await Doctor.findOne({ userId: roundingUser._id });
  if (!roundingDoc) {
    roundingDoc = await Doctor.create({
      name: 'Dr. Round Tester',
      specialization: 'ENT',
      consultationFee: 451,
      isAvailable: true,
      userId: roundingUser._id,
    });
  }
  roundingDoctorId = roundingDoc._id.toString();

  await new Promise((resolve) => {
    server = http.createServer(app);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      baseUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });

  // Login Patient 1 (seeded)
  const p1Res = await fetch(`${baseUrl}/api/v1/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'maya.lin@medislot.org', password: 'clinicPass2026' }),
  });
  const p1Body = await p1Res.json();
  patientOneToken = p1Body.token;
  patientOneId = p1Body.user.id;

  // Register/login Patient 2
  await User.deleteOne({ email: 'patient.two@medislot.org' });
  const p2Res = await fetch(`${baseUrl}/api/v1/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Second Patient',
      email: 'patient.two@medislot.org',
      password: 'clinicPass2026',
      phone: '9898989898',
    }),
  });
  const p2Body = await p2Res.json();
  patientTwoToken = p2Body.token;

  // Login Dr. Sharma & Dr. Vance
  const d1Res = await fetch(`${baseUrl}/api/v1/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'dr.sharma@medislot.org', password: 'doctorPass2026' }),
  });
  doctorSharmaToken = (await d1Res.json()).token;

  const d2Res = await fetch(`${baseUrl}/api/v1/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'dr.vance@medislot.org', password: 'doctorPass2026' }),
  });
  doctorVanceToken = (await d2Res.json()).token;

  const sharma = await Doctor.findOne({ name: 'Dr. Ananya Sharma' });
  const vance = await Doctor.findOne({ name: 'Dr. Marcus Vance' });
  const unavailable = await Doctor.findOne({ isAvailable: false });
  sharmaId = sharma._id.toString();
  vanceId = vance._id.toString();
  unavailableDoctorId = unavailable._id.toString();
});

test.after(async () => {
  console.log = originalConsoleLog;
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await mongoose.disconnect();
  if (mongod) {
    await mongod.stop();
  }
});

test('1 & 3. Successful in-person booking computes 100% fee, ignores client patientId/fee, and returns 201 immediately', async () => {
  const dateStr = futureDateStr(5);
  const startMs = Date.now();
  const res = await fetch(`${baseUrl}/api/v1/appointments`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${patientOneToken}`,
    },
    body: JSON.stringify({
      doctorId: sharmaId,
      patientId: new mongoose.Types.ObjectId().toString(), // Must be ignored
      fee: 1, // Must be ignored
      date: dateStr,
      timeSlot: '09:00',
      visitType: 'in-person',
    }),
  });
  const elapsedMs = Date.now() - startMs;
  const body = await res.json();

  assert.equal(res.status, 201);
  assert.ok(elapsedMs < 1500, `Expected non-blocking HTTP 201 response, took ${elapsedMs}ms`);
  assert.equal(body.success, true);
  assert.match(body.appointmentNo, /^MS\d+$/);
  assert.equal(body.data.patientId, patientOneId);
  assert.equal(body.data.fee, 800);
  assert.equal(body.data.status, 'booked');
  assert.equal(body.data.isActive, true);
  assert.equal(body.data.date, `${dateStr}T00:00:00.000Z`);

  inPersonApptId = body.data._id;
});

test('2 & 4. Successful video booking calculates 80% fee rounded to nearest rupee', async () => {
  const dateStr = futureDateStr(5);
  const res = await fetch(`${baseUrl}/api/v1/appointments`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${patientOneToken}`,
    },
    body: JSON.stringify({
      doctorId: roundingDoctorId, // fee 451 -> 80% = 360.8 -> rounds to 361
      date: dateStr,
      timeSlot: '09:30',
      visitType: 'video',
    }),
  });
  const body = await res.json();

  assert.equal(res.status, 201);
  assert.equal(body.data.visitType, 'video');
  assert.equal(body.data.fee, 361);
  videoApptId = body.data._id;
});

test('5, 6 & 7. Unavailable doctor (400), past/invalid date (400), invalid time slot (400), invalid visitType (400)', async () => {
  const validDate = futureDateStr(6);

  // 5. Unavailable doctor
  const unavailRes = await fetch(`${baseUrl}/api/v1/appointments`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${patientOneToken}`,
    },
    body: JSON.stringify({
      doctorId: unavailableDoctorId,
      date: validDate,
      timeSlot: '10:00',
      visitType: 'in-person',
    }),
  });
  assert.equal(unavailRes.status, 400);

  // 6a. Past date
  const pastRes = await fetch(`${baseUrl}/api/v1/appointments`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${patientOneToken}`,
    },
    body: JSON.stringify({
      doctorId: sharmaId,
      date: '2020-01-15',
      timeSlot: '10:00',
      visitType: 'in-person',
    }),
  });
  assert.equal(pastRes.status, 400);

  // 6b. Invalid calendar date
  const badDateRes = await fetch(`${baseUrl}/api/v1/appointments`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${patientOneToken}`,
    },
    body: JSON.stringify({
      doctorId: sharmaId,
      date: '2027-02-30',
      timeSlot: '10:00',
      visitType: 'in-person',
    }),
  });
  assert.equal(badDateRes.status, 400);

  // 7a. Invalid time slot
  const badSlotRes = await fetch(`${baseUrl}/api/v1/appointments`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${patientOneToken}`,
    },
    body: JSON.stringify({
      doctorId: sharmaId,
      date: validDate,
      timeSlot: '14:00',
      visitType: 'in-person',
    }),
  });
  assert.equal(badSlotRes.status, 400);

  // 7b. Invalid visitType
  const badVisitRes = await fetch(`${baseUrl}/api/v1/appointments`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${patientOneToken}`,
    },
    body: JSON.stringify({
      doctorId: sharmaId,
      date: validDate,
      timeSlot: '10:00',
      visitType: 'home-visit',
    }),
  });
  assert.equal(badVisitRes.status, 400);
});

test('8. Duplicate active booking returns 409', async () => {
  const dateStr = futureDateStr(5);
  const dupRes = await fetch(`${baseUrl}/api/v1/appointments`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${patientTwoToken}`,
    },
    body: JSON.stringify({
      doctorId: sharmaId,
      date: dateStr,
      timeSlot: '09:00',
      visitType: 'video',
    }),
  });
  assert.equal(dupRes.status, 409);
});

test('9. Two concurrent booking requests for same doctor/date/slot: exactly one succeeds (201) and one gets 409', async () => {
  const dateStr = futureDateStr(8);
  const payload = {
    doctorId: sharmaId,
    date: dateStr,
    timeSlot: '11:00',
    visitType: 'in-person',
  };

  const [r1, r2] = await Promise.all([
    fetch(`${baseUrl}/api/v1/appointments`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${patientOneToken}`,
      },
      body: JSON.stringify(payload),
    }),
    fetch(`${baseUrl}/api/v1/appointments`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${patientTwoToken}`,
      },
      body: JSON.stringify(payload),
    }),
  ]);

  const statuses = [r1.status, r2.status].sort((a, b) => a - b);
  assert.deepEqual(statuses, [201, 409]);

  const winnerBody = r1.status === 201 ? await r1.json() : await r2.json();
  progressionApptId = winnerBody.data._id;

  // Ensure progressionApptId belongs to Dr. Sharma for status tests later
  assert.equal(winnerBody.data.doctorId, sharmaId);
});

test('10. GET /api/v1/appointments/my returns only logged-in patient appointments sorted newest first with populated doctor', async () => {
  const res = await fetch(`${baseUrl}/api/v1/appointments/my`, {
    headers: { Authorization: `Bearer ${patientOneToken}` },
  });
  const body = await res.json();

  assert.equal(res.status, 200);
  assert.equal(body.success, true);
  assert.ok(body.data.length >= 2);

  for (const appt of body.data) {
    assert.equal(appt.patientId, patientOneId);
    assert.ok(appt.doctorId && appt.doctorId.name && appt.doctorId.specialization);
    assert.equal(appt.doctorId.password, undefined);
    assert.equal(appt.patientId.password, undefined);
  }

  for (let i = 1; i < body.data.length; i += 1) {
    const prevDate = new Date(body.data[i - 1].date).getTime();
    const currDate = new Date(body.data[i].date).getTime();
    assert.ok(prevDate >= currDate, 'Expected newest appointments first');
  }
});

test('11, 12 & 13. Another patient gets 403 on cancel, owner cancels (isActive=false), and cancelled slot can be rebooked', async () => {
  // 12. Another patient cannot cancel
  const otherCancel = await fetch(`${baseUrl}/api/v1/appointments/${inPersonApptId}/cancel`, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${patientTwoToken}` },
  });
  assert.equal(otherCancel.status, 403);

  // 11. Owner cancels
  const cancelRes = await fetch(`${baseUrl}/api/v1/appointments/${inPersonApptId}/cancel`, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${patientOneToken}` },
  });
  const cancelBody = await cancelRes.json();
  assert.equal(cancelRes.status, 200);
  assert.equal(cancelBody.data.status, 'cancelled');
  assert.equal(cancelBody.data.isActive, false);

  // 13. Rebook the exact same slot
  const dateStr = futureDateStr(5);
  const rebookRes = await fetch(`${baseUrl}/api/v1/appointments`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${patientTwoToken}`,
    },
    body: JSON.stringify({
      doctorId: sharmaId,
      date: dateStr,
      timeSlot: '09:00',
      visitType: 'video',
    }),
  });
  const rebookBody = await rebookRes.json();
  assert.equal(rebookRes.status, 201);
  assert.equal(rebookBody.data.status, 'booked');
  assert.equal(rebookBody.data.isActive, true);
  assert.equal(rebookBody.data.fee, 640);
});

test('14, 15, 16 & 17. Doctor status progression, 403 for other doctor, 400 for invalid jumps & non-booked cancel', async () => {
  // 17. Another doctor (Dr. Vance) cannot update Dr. Sharma's appointment
  const wrongDoctor = await fetch(
    `${baseUrl}/api/v1/appointments/${progressionApptId}/status`,
    {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${doctorVanceToken}`,
      },
      body: JSON.stringify({ status: 'checked-in' }),
    }
  );
  assert.equal(wrongDoctor.status, 403);

  // 16a. Skipping booked -> completed returns 400
  const skipStep = await fetch(
    `${baseUrl}/api/v1/appointments/${progressionApptId}/status`,
    {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${doctorSharmaToken}`,
      },
      body: JSON.stringify({ status: 'completed' }),
    }
  );
  assert.equal(skipStep.status, 400);

  // 15a. Valid forward transition: booked -> checked-in
  const step1 = await fetch(
    `${baseUrl}/api/v1/appointments/${progressionApptId}/status`,
    {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${doctorSharmaToken}`,
      },
      body: JSON.stringify({ status: 'checked-in' }),
    }
  );
  assert.equal(step1.status, 200);
  assert.equal((await step1.json()).data.status, 'checked-in');

  // 14. Cancelling an appointment whose status is not 'booked' (checked-in or cancelled) returns 400
  const apptDoc = await Appointment.findById(progressionApptId);
  const ownerToken =
    apptDoc.patientId.toString() === patientOneId ? patientOneToken : patientTwoToken;
  const cancelCheckedIn = await fetch(
    `${baseUrl}/api/v1/appointments/${progressionApptId}/cancel`,
    {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${ownerToken}` },
    }
  );
  assert.equal(cancelCheckedIn.status, 400);

  const cancelAlreadyCancelled = await fetch(
    `${baseUrl}/api/v1/appointments/${inPersonApptId}/cancel`,
    {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${patientOneToken}` },
    }
  );
  assert.equal(cancelAlreadyCancelled.status, 400);

  // 15b. Valid forward transition: checked-in -> in-consultation
  const step2 = await fetch(
    `${baseUrl}/api/v1/appointments/${progressionApptId}/status`,
    {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${doctorSharmaToken}`,
      },
      body: JSON.stringify({ status: 'in-consultation' }),
    }
  );
  assert.equal(step2.status, 200);

  // 16b. Backward transition in-consultation -> checked-in returns 400
  const backward = await fetch(
    `${baseUrl}/api/v1/appointments/${progressionApptId}/status`,
    {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${doctorSharmaToken}`,
      },
      body: JSON.stringify({ status: 'checked-in' }),
    }
  );
  assert.equal(backward.status, 400);

  // 15c. Valid forward transition: in-consultation -> completed
  const step3 = await fetch(
    `${baseUrl}/api/v1/appointments/${progressionApptId}/status`,
    {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${doctorSharmaToken}`,
      },
      body: JSON.stringify({ status: 'completed' }),
    }
  );
  assert.equal(step3.status, 200);
  assert.equal((await step3.json()).data.status, 'completed');

  // 16c. Changing completed or cancelled appointment returns 400
  const postComplete = await fetch(
    `${baseUrl}/api/v1/appointments/${progressionApptId}/status`,
    {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${doctorSharmaToken}`,
      },
      body: JSON.stringify({ status: 'checked-in' }),
    }
  );
  assert.equal(postComplete.status, 400);

  const postCancel = await fetch(
    `${baseUrl}/api/v1/appointments/${inPersonApptId}/status`,
    {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${doctorSharmaToken}`,
      },
      body: JSON.stringify({ status: 'checked-in' }),
    }
  );
  assert.equal(postCancel.status, 400);
});

test('18, 19 & 20. Reminder start/done logs ~2s apart after HTTP 201 & request log; MongoDB references stored', async () => {
  // Wait long enough for 2s reminder timers from bookings to finish
  await new Promise((resolve) => setTimeout(resolve, 2300));

  const startIdx = capturedLogs.findIndex((l) => l.line.includes('[REMINDER] start'));
  const reqIdx = capturedLogs.findIndex((l) =>
    l.line.includes('[POST] [/api/v1/appointments] [201]')
  );
  const doneIdx = capturedLogs.findIndex((l) => l.line.includes('[REMINDER] done'));

  assert.ok(startIdx !== -1, 'Expected [REMINDER] start log');
  assert.ok(reqIdx !== -1, 'Expected requestLogger 201 log');
  assert.ok(doneIdx !== -1, 'Expected [REMINDER] done log');

  // Verify HTTP request log appears before reminder done log
  assert.ok(
    reqIdx < doneIdx,
    `Expected HTTP 201 request log (idx ${reqIdx}) before reminder done log (idx ${doneIdx})`
  );

  // Verify ~2000ms gap between first start and its corresponding done
  const firstStart = capturedLogs[startIdx];
  const apptNoMatch = firstStart.line.match(/appointmentNo=(MS\d+)/);
  assert.ok(apptNoMatch);
  const matchingDone = capturedLogs.find(
    (l) => l.line.includes('[REMINDER] done') && l.line.includes(apptNoMatch[1])
  );
  assert.ok(matchingDone);
  const gapMs = matchingDone.ts - firstStart.ts;
  assert.ok(gapMs >= 1900 && gapMs <= 2600, `Expected ~2000ms delay, got ${gapMs}ms`);

  // 20. Verify MongoDB stored appointment data and references directly
  const savedVideo = await Appointment.findById(videoApptId).populate('doctorId').populate('patientId');
  assert.ok(savedVideo);
  assert.equal(savedVideo.doctorId._id.toString(), roundingDoctorId);
  assert.equal(savedVideo.patientId._id.toString(), patientOneId);
  assert.equal(savedVideo.date.getUTCHours(), 0);
  assert.equal(savedVideo.fee, 361);
  assert.equal(savedVideo.visitType, 'video');
});
