import crypto from 'node:crypto';
import { Appointment, STATUS_TRANSITIONS } from '../models/Appointment.js';
import { Doctor } from '../models/Doctor.js';
import { AppError } from '../utils/AppError.js';
import appointmentEvents from '../events/appointmentEvents.js';

function generateAppointmentNo() {
  const randomDigits = crypto.randomInt(10000, 99999);
  return `MS${Date.now()}${randomDigits}`;
}

/**
 * POST /api/v1/appointments
 * Patient-only endpoint to book an appointment.
 * Fee is computed server-side (100% in-person, 80% rounded for video).
 * Emits 'appointment-booked' asynchronously without delaying the 201 response.
 */
export async function bookAppointment(req, res, next) {
  try {
    const { doctorId, date, timeSlot, visitType } = req.validatedBooking;

    const doctor = await Doctor.findById(doctorId);
    if (!doctor) {
      return next(new AppError('Doctor not found.', 404));
    }

    if (!doctor.isAvailable) {
      return next(
        new AppError('Selected doctor is currently unavailable for appointments.', 400)
      );
    }

    const calculatedFee =
      visitType === 'video'
        ? Math.round(doctor.consultationFee * 0.8)
        : doctor.consultationFee;

    const appointment = await Appointment.create({
      appointmentNo: generateAppointmentNo(),
      patientId: req.user.id,
      doctorId: doctor._id,
      date,
      timeSlot,
      visitType,
      fee: calculatedFee,
      status: 'booked',
      isActive: true,
    });

    appointmentEvents.emit('appointment-booked', {
      appointmentNo: appointment.appointmentNo,
      doctorName: doctor.name,
      date: appointment.date.toISOString().slice(0, 10),
      timeSlot: appointment.timeSlot,
    });

    return res.status(201).json({
      success: true,
      message: 'Appointment booked successfully.',
      appointmentNo: appointment.appointmentNo,
      data: appointment,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/v1/appointments/my
 * Patient-only endpoint returning only the logged-in patient's appointments,
 * sorted newest first with doctor name and specialization populated.
 */
export async function getMyAppointments(req, res, next) {
  try {
    const appointments = await Appointment.find({ patientId: req.user.id })
      .populate('doctorId', 'name specialization')
      .sort({ date: -1, createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: appointments.length,
      data: appointments,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * PATCH /api/v1/appointments/:id/cancel
 * Patient-only endpoint allowing the appointment owner to cancel a 'booked' appointment.
 * Releases the slot by setting isActive to false.
 */
export async function cancelAppointment(req, res, next) {
  try {
    const appointment = await Appointment.findById(req.params.id);
    if (!appointment) {
      return next(new AppError('Appointment not found.', 404));
    }

    if (appointment.patientId.toString() !== req.user.id) {
      return next(
        new AppError('Forbidden: you can only cancel your own appointments.', 403)
      );
    }

    if (appointment.status !== 'booked') {
      return next(
        new AppError(
          `Only appointments with status 'booked' can be cancelled. Current status: '${appointment.status}'.`,
          400
        )
      );
    }

    appointment.status = 'cancelled';
    appointment.isActive = false;
    await appointment.save();

    return res.status(200).json({
      success: true,
      message: 'Appointment cancelled successfully.',
      data: appointment,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * PATCH /api/v1/appointments/:id/status
 * Doctor-only endpoint enforcing strict forward progression:
 * booked -> checked-in -> in-consultation -> completed
 */
export async function updateAppointmentStatus(req, res, next) {
  try {
    const { status: nextStatus } = req.body;

    const doctor = await Doctor.findOne({ userId: req.user.id });
    if (!doctor) {
      return next(new AppError('Doctor profile not found for this account.', 404));
    }

    const appointment = await Appointment.findById(req.params.id);
    if (!appointment) {
      return next(new AppError('Appointment not found.', 404));
    }

    if (appointment.doctorId.toString() !== doctor._id.toString()) {
      return next(
        new AppError('Forbidden: you can only update appointments assigned to you.', 403)
      );
    }

    if (appointment.status === 'cancelled' || appointment.status === 'completed') {
      return next(
        new AppError(
          `Cannot modify status of an appointment that is already '${appointment.status}'.`,
          400
        )
      );
    }

    const allowedNext = STATUS_TRANSITIONS[appointment.status];
    if (allowedNext !== nextStatus) {
      return next(
        new AppError(
          `Invalid status transition from '${appointment.status}' to '${nextStatus}'. Expected '${allowedNext}'.`,
          400
        )
      );
    }

    appointment.status = nextStatus;
    await appointment.save();

    return res.status(200).json({
      success: true,
      message: `Appointment status updated to '${nextStatus}'.`,
      data: appointment,
    });
  } catch (err) {
    return next(err);
  }
}
