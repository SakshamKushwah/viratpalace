import { Router } from 'express';
import {
  createBookingHold,
  createManualBooking,
  getAdminBookingById,
  getBookingStatusByCode,
  listAdminBookings,
  updateBookingStatus,
} from '../controllers/bookingController.js';
import { requireDbConnection } from '../middleware/dbReadyMiddleware.js';
import { requireOwner } from '../middleware/authMiddleware.js';
import { bookingHoldRateLimiter } from '../middleware/rateLimitMiddleware.js';
import { validateRequest } from '../middleware/validateMiddleware.js';
import {
  bookingCodeParamsSchema,
  bookingHoldCreateBodySchema,
  bookingListQuerySchema,
  bookingManualCreateBodySchema,
  bookingStatusUpdateBodySchema,
  objectIdParamsSchema,
} from '../validations/apiSchemas.js';

const router = Router();

router.use(requireDbConnection);

// Public customer booking hold & redacted status lookup
router.post(
  '/hold',
  bookingHoldRateLimiter,
  validateRequest({ body: bookingHoldCreateBodySchema }),
  createBookingHold
);

router.get(
  '/status/:bookingCode',
  validateRequest({ params: bookingCodeParamsSchema }),
  getBookingStatusByCode
);

// Owner-protected booking management
router.get(
  '/',
  ...requireOwner,
  validateRequest({ query: bookingListQuerySchema }),
  listAdminBookings
);

router.post(
  '/manual',
  ...requireOwner,
  validateRequest({ body: bookingManualCreateBodySchema }),
  createManualBooking
);

router.get(
  '/:id',
  ...requireOwner,
  validateRequest({ params: objectIdParamsSchema }),
  getAdminBookingById
);

router.patch(
  '/:id/status',
  ...requireOwner,
  validateRequest({
    params: objectIdParamsSchema,
    body: bookingStatusUpdateBodySchema,
  }),
  updateBookingStatus
);

export default router;
