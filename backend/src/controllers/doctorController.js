import { Doctor } from '../models/Doctor.js';
import { AppError } from '../utils/AppError.js';
import {
  DOCTORS_CACHE_KEY,
  delCache,
  getCache,
  setCache,
} from '../utils/cache.js';

function formatPublicDoctor(doc) {
  return {
    _id: doc._id.toString(),
    name: doc.name,
    specialization: doc.specialization,
    consultationFee: doc.consultationFee,
    isAvailable: doc.isAvailable,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

/**
 * GET /api/v1/doctors
 * Public endpoint returning all clinic doctors with 60s NodeCache caching.
 */
export async function listDoctors(_req, res, next) {
  try {
    const startNs = process.hrtime.bigint();
    const cachedDoctors = getCache(DOCTORS_CACHE_KEY);

    if (cachedDoctors) {
      const elapsedMs = Number(process.hrtime.bigint() - startNs) / 1e6;
      res.set('X-Cache', 'HIT');
      console.log(
        `[Cache] GET /api/v1/doctors -> X-Cache: HIT (${elapsedMs.toFixed(2)}ms)`
      );
      return res.status(200).json({
        success: true,
        count: cachedDoctors.length,
        data: cachedDoctors,
      });
    }

    const docs = await Doctor.find()
      .select('_id name specialization consultationFee isAvailable createdAt updatedAt')
      .sort({ name: 1 })
      .lean();

    const doctors = docs.map(formatPublicDoctor);
    setCache(DOCTORS_CACHE_KEY, doctors);

    const elapsedMs = Number(process.hrtime.bigint() - startNs) / 1e6;
    res.set('X-Cache', 'MISS');
    console.log(
      `[Cache] GET /api/v1/doctors -> X-Cache: MISS (${elapsedMs.toFixed(2)}ms)`
    );

    return res.status(200).json({
      success: true,
      count: doctors.length,
      data: doctors,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * PATCH /api/v1/doctors/:id
 * Doctor-only endpoint allowing an authenticated doctor to update their own availability.
 * Invalidates the 'doctors:all' cache key upon update.
 */
export async function updateDoctorAvailability(req, res, next) {
  try {
    const { id } = req.params;
    const { isAvailable } = req.body;

    const doctor = await Doctor.findById(id);
    if (!doctor) {
      return next(new AppError('Doctor not found.', 404));
    }

    if (doctor.userId.toString() !== req.user.id) {
      return next(
        new AppError("Forbidden: you can only update your own doctor availability.", 403)
      );
    }

    doctor.isAvailable = isAvailable;
    await doctor.save();

    delCache(DOCTORS_CACHE_KEY);
    console.log(`[Cache] Invalidated key '${DOCTORS_CACHE_KEY}' after doctor ${id} update`);

    return res.status(200).json({
      success: true,
      message: 'Doctor availability updated successfully.',
      data: formatPublicDoctor(doctor),
    });
  } catch (err) {
    return next(err);
  }
}
