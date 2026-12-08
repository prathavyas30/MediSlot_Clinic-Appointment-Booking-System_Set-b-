import mongoose from 'mongoose';
import {
  ALLOWED_TIME_SLOTS,
  ALLOWED_VISIT_TYPES,
  APPOINTMENT_STATUSES,
} from '../models/Appointment.js';
import { AppError } from '../utils/AppError.js';
import { getTodayMidnightUTC, parseMidnightUTCDate } from '../utils/dateUtils.js';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_REGEX = /^\d{10}$/;

function normalizeVisitType(raw) {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (trimmed === 'in-person' || trimmed === 'In-person') return 'in-person';
  if (trimmed === 'video' || trimmed === 'Video') return 'video';
  return '';
}

export function validateRegister(req, _res, next) {
  const { name, email, password, phone } = req.body ?? {};
  const errors = [];

  if (!name || typeof name !== 'string' || name.trim().length < 2) {
    errors.push('name must be at least 2 characters');
  }
  if (!email || typeof email !== 'string' || !EMAIL_REGEX.test(email.trim())) {
    errors.push('email must be a valid email address');
  }
  if (!password || typeof password !== 'string' || password.length < 6) {
    errors.push('password must be at least 6 characters');
  }
  if (!phone || typeof phone !== 'string' || !PHONE_REGEX.test(phone.trim())) {
    errors.push('phone must be a valid 10-digit number');
  }

  if (errors.length > 0) {
    return next(new AppError('Validation failed', 400, errors));
  }
  return next();
}

export function validateLogin(req, _res, next) {
  const { email, password } = req.body ?? {};
  const errors = [];

  if (!email || typeof email !== 'string' || !EMAIL_REGEX.test(email.trim())) {
    errors.push('email must be a valid email address');
  }
  if (!password || typeof password !== 'string' || password.length === 0) {
    errors.push('password is required');
  }

  if (errors.length > 0) {
    return next(new AppError('Validation failed', 400, errors));
  }
  return next();
}

export function validateObjectIdParam(paramName = 'id') {
  return (req, _res, next) => {
    const value = req.params?.[paramName];
    if (!value || !mongoose.Types.ObjectId.isValid(value)) {
      return next(new AppError(`Invalid ${paramName} parameter`, 400));
    }
    return next();
  };
}

export function validateBookingInput(req, _res, next) {
  const { doctorId, date, timeSlot, visitType } = req.body ?? {};
  const errors = [];

  if (!doctorId || !mongoose.Types.ObjectId.isValid(doctorId)) {
    errors.push('doctorId must be a valid MongoDB ObjectId');
  }

  const normalizedDate = parseMidnightUTCDate(date);
  if (!normalizedDate) {
    errors.push('date must be a valid calendar date in YYYY-MM-DD format');
  } else if (normalizedDate < getTodayMidnightUTC()) {
    errors.push('date cannot be in the past');
  }

  if (!timeSlot || !ALLOWED_TIME_SLOTS.includes(timeSlot)) {
    errors.push(`timeSlot must be one of: ${ALLOWED_TIME_SLOTS.join(', ')}`);
  }

  const normalizedVisitType = normalizeVisitType(visitType);
  if (!normalizedVisitType || !ALLOWED_VISIT_TYPES.includes(normalizedVisitType)) {
    errors.push(`visitType must be one of: ${ALLOWED_VISIT_TYPES.join(', ')}`);
  }

  if (errors.length > 0) {
    return next(new AppError('Invalid booking input', 400, errors));
  }

  req.validatedBooking = {
    doctorId,
    date: normalizedDate,
    timeSlot,
    visitType: normalizedVisitType,
  };
  return next();
}

export function validateStatusInput(req, _res, next) {
  const { status } = req.body ?? {};
  if (!status || !APPOINTMENT_STATUSES.includes(status)) {
    return next(
      new AppError(`status must be one of: ${APPOINTMENT_STATUSES.join(', ')}`, 400)
    );
  }
  return next();
}

export function validateDoctorAvailability(req, _res, next) {
  const { isAvailable } = req.body ?? {};
  if (typeof isAvailable !== 'boolean') {
    return next(
      new AppError('isAvailable is required and must be a boolean.', 400)
    );
  }
  return next();
}
