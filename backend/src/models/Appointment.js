import mongoose from 'mongoose';
import { parseMidnightUTCDate } from '../utils/dateUtils.js';

export const ALLOWED_TIME_SLOTS = [
  '09:00',
  '09:30',
  '10:00',
  '10:30',
  '11:00',
  '11:30',
  '12:00',
  '12:30',
];

export const ALLOWED_VISIT_TYPES = ['in-person', 'video'];

export const APPOINTMENT_STATUSES = [
  'booked',
  'checked-in',
  'in-consultation',
  'completed',
  'cancelled',
];

export const STATUS_TRANSITIONS = {
  booked: 'checked-in',
  'checked-in': 'in-consultation',
  'in-consultation': 'completed',
};

const appointmentSchema = new mongoose.Schema(
  {
    appointmentNo: {
      type: String,
      required: [true, 'Appointment number is required'],
      unique: true,
      trim: true,
    },
    patientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Patient reference is required'],
    },
    doctorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Doctor',
      required: [true, 'Doctor reference is required'],
    },
    date: {
      type: Date,
      required: [true, 'Appointment date is required'],
      set(value) {
        const normalized = parseMidnightUTCDate(value);
        return normalized ?? value;
      },
      validate: {
        validator(value) {
          return (
            value instanceof Date &&
            !Number.isNaN(value.getTime()) &&
            value.getUTCHours() === 0 &&
            value.getUTCMinutes() === 0 &&
            value.getUTCSeconds() === 0 &&
            value.getUTCMilliseconds() === 0
          );
        },
        message: 'Appointment date must be normalized to midnight UTC',
      },
    },
    timeSlot: {
      type: String,
      required: [true, 'Time slot is required'],
      enum: {
        values: ALLOWED_TIME_SLOTS,
        message: 'Invalid time slot. Allowed slots are 09:00 through 12:30 in 30-minute intervals',
      },
    },
    visitType: {
      type: String,
      required: [true, 'Visit type is required'],
      enum: {
        values: ALLOWED_VISIT_TYPES,
        message: 'Visit type must be in-person or video',
      },
    },
    fee: {
      type: Number,
      required: [true, 'Fee is required'],
      min: [0, 'Fee cannot be negative'],
    },
    status: {
      type: String,
      required: true,
      enum: {
        values: APPOINTMENT_STATUSES,
        message: 'Invalid appointment status',
      },
      default: 'booked',
    },
    isActive: {
      type: Boolean,
      required: true,
      default: true,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret.__v;
        return ret;
      },
    },
  }
);

// Atomic database-level double-booking protection across multiple backend instances.
// Cancellation sets isActive=false, immediately releasing (doctorId, date, timeSlot) for rebooking.
appointmentSchema.index(
  { doctorId: 1, date: 1, timeSlot: 1 },
  {
    unique: true,
    partialFilterExpression: { isActive: true },
  }
);

appointmentSchema.index({ patientId: 1, date: -1 });

export const Appointment = mongoose.model('Appointment', appointmentSchema);
