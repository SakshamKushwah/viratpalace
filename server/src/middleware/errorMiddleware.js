import { env } from '../config/env.js';
import { logger } from '../config/logger.js';

export class AppError extends Error {
  constructor(message, statusCode = 500, code = 'INTERNAL_ERROR', details = []) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    this.isOperational = true;
  }
}

export function asyncHandler(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

export function notFoundHandler(req, res) {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
    error: {
      code: 'ROUTE_NOT_FOUND',
    },
  });
}

export function errorHandler(err, req, res, _next) {
  let statusCode = err.statusCode || 500;
  let code = err.code || 'INTERNAL_ERROR';
  let message = err.message || 'Internal Server Error';
  let details = err.details || [];

  // Normalize Mongoose duplicate key errors
  if (err.code === 11000) {
    statusCode = 409;
    code = 'DUPLICATE_RESOURCE';
    const fields = Object.keys(err.keyPattern || err.keyValue || {});
    message = fields.length
      ? `A record with this ${fields.join(', ')} already exists.`
      : 'Duplicate resource conflict.';
  } else if (err.name === 'CastError') {
    statusCode = 400;
    code = 'INVALID_IDENTIFIER';
    message = `Invalid identifier provided for ${err.path}.`;
  } else if (err.name === 'ValidationError') {
    statusCode = 400;
    code = 'SCHEMA_VALIDATION_ERROR';
    details = Object.values(err.errors || {}).map((e) => ({
      field: e.path,
      message: e.message,
    }));
    message = 'Database validation failed.';
  } else if (err.type === 'entity.parse.failed') {
    statusCode = 400;
    code = 'MALFORMED_JSON';
    message = 'Malformed JSON request payload.';
  }

  if (statusCode >= 500) {
    logger.error({ err, path: req.originalUrl }, 'Unhandled server error');
  }

  res.status(statusCode).json({
    success: false,
    message:
      statusCode >= 500 && env.NODE_ENV === 'production'
        ? 'An unexpected error occurred. Please try again later.'
        : message,
    error: {
      code,
      ...(details.length ? { details } : {}),
    },
  });
}
