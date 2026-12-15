import { Router } from 'express';
import {
  blockDates,
  checkDateRangeAvailability,
  getAdminAvailability,
  getPublicAvailability,
  unblockDates,
} from '../controllers/availabilityController.js';
import { requireDbConnection } from '../middleware/dbReadyMiddleware.js';
import { requireOwner } from '../middleware/authMiddleware.js';
import { validateRequest } from '../middleware/validateMiddleware.js';
import {
  availabilityBlockBodySchema,
  availabilityCheckQuerySchema,
  availabilityMonthQuerySchema,
  availabilityUnblockBodySchema,
} from '../validations/apiSchemas.js';

const router = Router();

router.use(requireDbConnection);

router.get(
  '/',
  validateRequest({ query: availabilityMonthQuerySchema }),
  getPublicAvailability
);
router.get(
  '/admin',
  ...requireOwner,
  validateRequest({ query: availabilityMonthQuerySchema }),
  getAdminAvailability
);
router.get(
  '/check',
  validateRequest({ query: availabilityCheckQuerySchema }),
  checkDateRangeAvailability
);
router.post(
  '/block',
  ...requireOwner,
  validateRequest({ body: availabilityBlockBodySchema }),
  blockDates
);
router.post(
  '/unblock',
  ...requireOwner,
  validateRequest({ body: availabilityUnblockBodySchema }),
  unblockDates
);

export default router;
