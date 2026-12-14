import { ZodError } from 'zod';
import { sendError } from '../utils/apiResponse.js';
import { env } from '../config/env.js';

/**
 * Domain error with HTTP status code and machine-readable error code.
 */
export class ApiError extends Error {
  constructor(statusCode, code, message, details = null) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    this.isOperational = true;
  }
}

export function notFoundHandler(req, res) {
  return sendError(res, 'NOT_FOUND', `Route not found: ${req.method} ${req.originalUrl}`, 404);
}

export function errorHandler(err, req, res, _next) {
  if (err instanceof ApiError) {
    return sendError(res, err.code, err.message, err.statusCode, err.details);
  }

  if (err instanceof ZodError) {
    const details = err.issues.map((issue) => ({
      path: issue.path.join('.'),
      message: issue.message,
    }));
    return sendError(res, 'VALIDATION_ERROR', 'Invalid request input', 400, details);
  }

  if (err?.name === 'ValidationError') {
    const details = Object.values(err.errors || {}).map((e) => ({
      path: e.path,
      message: e.message,
    }));
    return sendError(res, 'MONGOOSE_VALIDATION_ERROR', 'Database validation failed', 400, details);
  }

  if (err?.name === 'CastError') {
    return sendError(res, 'INVALID_ID', `Invalid identifier for ${err.path}`, 400);
  }

  if (err?.code === 11000) {
    const fields = Object.keys(err.keyPattern || {});
    return sendError(
      res,
      'DUPLICATE_RESOURCE',
      `A record with that ${fields.join(', ') || 'value'} already exists`,
      409
    );
  }

  if (err?.name === 'MulterError') {
    const msg =
      err.code === 'LIMIT_FILE_SIZE'
        ? 'Uploaded file exceeds the allowed size limit'
        : err.message;
    return sendError(res, 'UPLOAD_ERROR', msg, 400);
  }

  if (err?.name === 'JsonWebTokenError' || err?.name === 'TokenExpiredError') {
    return sendError(res, 'INVALID_TOKEN', 'Authentication token is invalid or expired', 401);
  }

  if (env.isDev) {
    console.error('Unhandled error:', err);
  }

  return sendError(
    res,
    'INTERNAL_SERVER_ERROR',
    env.isProd ? 'An unexpected error occurred' : err.message || 'Internal server error',
    500
  );
}
