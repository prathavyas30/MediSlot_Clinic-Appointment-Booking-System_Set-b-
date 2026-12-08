import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import { User } from '../models/User.js';
import { Doctor } from '../models/Doctor.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const SEED_USERS = [
  {
    name: 'Maya Lin',
    email: 'maya.lin@medislot.org',
    password: 'clinicPass2026',
    phone: '9820144510',
    role: 'patient',
  },
  {
    name: 'Clinic Admin',
    email: 'admin@medislot.org',
    password: 'adminPass2026',
    phone: '9820100001',
    role: 'admin',
  },
];

const SEED_DOCTORS = [
  {
    name: 'Dr. Ananya Sharma',
    email: 'dr.sharma@medislot.org',
    password: 'doctorPass2026',
    phone: '9811273920',
    specialization: 'Cardiology',
    consultationFee: 800,
    isAvailable: true,
  },
  {
    name: 'Dr. Marcus Vance',
    email: 'dr.vance@medislot.org',
    password: 'doctorPass2026',
    phone: '9765421890',
    specialization: 'Dermatology',
    consultationFee: 600,
    isAvailable: true,
  },
  {
    name: 'Dr. Priya Nair',
    email: 'dr.nair@medislot.org',
    password: 'doctorPass2026',
    phone: '9940165234',
    specialization: 'Pediatrics',
    consultationFee: 500,
    isAvailable: true,
  },
  {
    name: 'Dr. Samuel Chen',
    email: 'dr.chen@medislot.org',
    password: 'doctorPass2026',
    phone: '9886031045',
    specialization: 'General Medicine',
    consultationFee: 450,
    isAvailable: true,
  },
  {
    name: 'Dr. Nadia Al-Mansoor',
    email: 'dr.mansoor@medislot.org',
    password: 'doctorPass2026',
    phone: '9819054321',
    specialization: 'Orthopedics',
    consultationFee: 900,
    isAvailable: false, // Intentionally unavailable doctor for exam requirement
  },
];

async function upsertUser({ name, email, password, phone, role }) {
  const normalizedEmail = email.toLowerCase().trim();
  let user = await User.findOne({ email: normalizedEmail });
  if (!user) {
    user = await User.create({ name, email: normalizedEmail, password, phone, role });
    return { user, created: true };
  }
  return { user, created: false };
}

export async function runSeed() {
  let usersCreated = 0;
  let doctorsCreated = 0;

  for (const entry of SEED_USERS) {
    const { created } = await upsertUser(entry);
    if (created) usersCreated += 1;
  }

  for (const docEntry of SEED_DOCTORS) {
    const { user, created: userCreated } = await upsertUser({
      name: docEntry.name,
      email: docEntry.email,
      password: docEntry.password,
      phone: docEntry.phone,
      role: 'doctor',
    });
    if (userCreated) usersCreated += 1;

    const existingDoctor = await Doctor.findOne({ userId: user._id });
    if (!existingDoctor) {
      await Doctor.create({
        name: docEntry.name,
        specialization: docEntry.specialization,
        consultationFee: docEntry.consultationFee,
        isAvailable: docEntry.isAvailable,
        userId: user._id,
      });
      doctorsCreated += 1;
    }
  }

  return { usersCreated, doctorsCreated };
}

const isDirectExecution =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectExecution) {
  connectDB()
    .then(async () => {
      const summary = await runSeed();
      console.log(
        `[Seed] Complete. Users created: ${summary.usersCreated}, Doctors created: ${summary.doctorsCreated}`
      );
      await mongoose.disconnect();
      process.exit(0);
    })
    .catch(async (err) => {
      console.error('[Seed] Failed:', err.message);
      await mongoose.disconnect().catch(() => {});
      process.exit(1);
    });
}
