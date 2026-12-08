import { Router } from 'express';
import {
  listDoctors,
  updateDoctorAvailability,
} from '../controllers/doctorController.js';
import { authGuard } from '../middleware/authGuard.js';
import { authorize } from '../middleware/authorize.js';
import {
  validateDoctorAvailability,
  validateObjectIdParam,
} from '../middleware/validate.js';

const router = Router();

router.get('/', listDoctors);

router.patch(
  '/:id',
  authGuard,
  authorize('doctor'),
  validateObjectIdParam('id'),
  validateDoctorAvailability,
  updateDoctorAvailability
);

export default router;
