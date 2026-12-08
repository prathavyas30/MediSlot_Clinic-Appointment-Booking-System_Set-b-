/**
 * Fallback 404 handler for unmatched routes.
 */
export function notFoundHandler(req, res) {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
}

/**
 * Centralized JSON error handler.
 * Never exposes stack traces or sensitive fields such as password hashes.
 */
export function errorHandler(err, _req, res, _next) {
  let statusCode = err.statusCode || 500;
  let message = err.isOperational ? err.message : 'Internal server error';
  let details = err.details;

  if (err.name === 'ValidationError') {
    statusCode = 400;
    message = 'Validation failed';
    details = Object.values(err.errors).map((e) => e.message);
  } else if (err.name === 'CastError') {
    statusCode = 400;
    message = `Invalid ${err.path || 'identifier'} format`;
  } else if (err.code === 11000) {
    statusCode = 409;
    const keyFields = Object.keys(err.keyPattern || err.keyValue || {});
    if (keyFields.includes('doctorId') && keyFields.includes('timeSlot')) {
      message = 'This time slot is already booked for the selected doctor and date.';
    } else if (keyFields.includes('email')) {
      message = 'An account with this email already exists.';
    } else {
      message = 'Duplicate resource conflict.';
    }
  } else if (err.name === 'JsonWebTokenError') {
    statusCode = 401;
    message = 'Invalid authentication token.';
  } else if (err.name === 'TokenExpiredError') {
    statusCode = 401;
    message = 'Authentication token has expired.';
  } else if (err.type === 'entity.parse.failed') {
    statusCode = 400;
    message = 'Malformed JSON request body.';
  }

  if (statusCode >= 500) {
    console.error('[ServerError]', err.message);
  }

  const payload = {
    success: false,
    message,
  };
  if (Array.isArray(details) && details.length > 0) {
    payload.details = details;
  }

  res.status(statusCode).json(payload);
}
