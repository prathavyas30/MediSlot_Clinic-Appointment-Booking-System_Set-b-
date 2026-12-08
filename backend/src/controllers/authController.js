import jwt from 'jsonwebtoken';
import { User } from '../models/User.js';
import { Doctor } from '../models/Doctor.js';
import { AppError } from '../utils/AppError.js';

function signToken(user) {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new AppError('JWT_SECRET is not configured on the server.', 500);
  }
  return jwt.sign(
    { id: user._id.toString(), role: user.role },
    secret,
    { expiresIn: process.env.JWT_EXPIRES_IN || '1h' }
  );
}

function sanitizeUser(user, doctorId = null) {
  const payload = {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    phone: user.phone,
    role: user.role,
  };
  if (doctorId) {
    payload.doctorId = doctorId;
  }
  return payload;
}

/**
 * POST /api/v1/auth/register
 * Always creates a 'patient' account regardless of any role supplied by the client.
 */
export async function register(req, res, next) {
  try {
    const { name, email, password, phone } = req.body;
    const normalizedEmail = email.toLowerCase().trim();

    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      return next(new AppError('An account with this email already exists.', 409));
    }

    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password,
      phone: phone.trim(),
      role: 'patient', // Strictly enforce patient role on public registration
    });

    const token = signToken(user);

    return res.status(201).json({
      success: true,
      message: 'Patient account registered successfully.',
      token,
      user: sanitizeUser(user),
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/v1/auth/login
 * Authenticates patient, doctor, or admin and returns a 1-hour JWT.
 */
export async function login(req, res, next) {
  try {
    const { email, password } = req.body;
    const normalizedEmail = email.toLowerCase().trim();

    const user = await User.findOne({ email: normalizedEmail }).select('+password');
    if (!user) {
      return next(new AppError('Invalid email or password.', 401));
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return next(new AppError('Invalid email or password.', 401));
    }

    const token = signToken(user);
    let doctorId = null;
    if (user.role === 'doctor') {
      const doctor = await Doctor.findOne({ userId: user._id }).select('_id').lean();
      doctorId = doctor ? doctor._id.toString() : null;
    }

    return res.status(200).json({
      success: true,
      message: 'Login successful.',
      token,
      user: sanitizeUser(user, doctorId),
    });
  } catch (err) {
    return next(err);
  }
}
