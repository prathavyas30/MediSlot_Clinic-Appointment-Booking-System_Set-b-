import { Router } from 'express';
import {
  bookAppointment,
  cancelAppointment,
  getMyAppointments,
  updateAppointmentStatus,
} from '../controllers/appointmentController.js';
import { authGuard } from '../middleware/authGuard.js';
import { authorize } from '../middleware/authorize.js';
import {
  validateBookingInput,
  validateObjectIdParam,
  validateStatusInput,
} from '../middleware/validate.js';

const router = Router();

router.post(
  '/',
  authGuard,
  authorize('patient'),
  validateBookingInput,
  bookAppointment
);

router.get('/my', authGuard, authorize('patient'), getMyAppointments);

router.patch(
  '/:id/cancel',
  authGuard,
  authorize('patient'),
  validateObjectIdParam('id'),
  cancelAppointment
);

router.patch(
  '/:id/status',
  authGuard,
  authorize('doctor'),
  validateObjectIdParam('id'),
  validateStatusInput,
  updateAppointmentStatus
);

export default router;
