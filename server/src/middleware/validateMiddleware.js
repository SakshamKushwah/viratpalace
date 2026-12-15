import { AppError } from './errorMiddleware.js';

export function validateRequest({ body, query, params } = {}) {
  return (req, _res, next) => {
    try {
      if (params) {
        req.params = params.parse(req.params);
      }
      if (query) {
        req.query = query.parse(req.query);
      }
      if (body) {
        req.body = body.parse(req.body);
      }
      return next();
    } catch (err) {
      if (err?.issues) {
        const details = err.issues.map((issue) => ({
          field: issue.path.join('.') || 'request',
          message: issue.message,
        }));
        return next(
          new AppError(
            'Request validation failed.',
            400,
            'VALIDATION_ERROR',
            details
          )
        );
      }
      return next(err);
    }
  };
}
