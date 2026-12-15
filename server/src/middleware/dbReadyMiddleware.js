import { isDatabaseConnected } from '../config/db.js';
import { AppError } from './errorMiddleware.js';

export function requireDbConnection(_req, _res, next) {
  if (!isDatabaseConnected()) {
    return next(
      new AppError(
        'Database connection is not active. Configure MONGO_URI to enable data operations.',
        503,
        'DATABASE_NOT_CONNECTED'
      )
    );
  }
  return next();
}
