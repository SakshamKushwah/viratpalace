import { Router } from 'express';
import {
  createPaymentOrder,
  getAdminPayments,
  reportPaymentFailure,
  verifyPayment,
} from '../controllers/paymentController.js';
import { requireDbConnection } from '../middleware/dbReadyMiddleware.js';
import { requireOwner } from '../middleware/authMiddleware.js';
import { paymentRateLimiter } from '../middleware/rateLimitMiddleware.js';
import { validateRequest } from '../middleware/validateMiddleware.js';
import {
  paymentCreateOrderBodySchema,
  paymentFailureBodySchema,
  paymentListQuerySchema,
  paymentVerifyBodySchema,
} from '../validations/apiSchemas.js';

const router = Router();

router.use(requireDbConnection);

// Public customer checkout endpoints (rate-limited & strictly validated)
router.post(
  '/create-order',
  paymentRateLimiter,
  validateRequest({ body: paymentCreateOrderBodySchema }),
  createPaymentOrder
);

router.post(
  '/verify',
  paymentRateLimiter,
  validateRequest({ body: paymentVerifyBodySchema }),
  verifyPayment
);

router.post(
  '/failure',
  paymentRateLimiter,
  validateRequest({ body: paymentFailureBodySchema }),
  reportPaymentFailure
);

// Owner-protected payment ledger
router.get(
  '/',
  ...requireOwner,
  validateRequest({ query: paymentListQuerySchema }),
  getAdminPayments
);

export default router;
