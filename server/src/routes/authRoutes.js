import { Router } from 'express';
import {
  getCurrentOwner,
  loginOwner,
  logoutOwner,
} from '../controllers/authController.js';
import { requireDbConnection } from '../middleware/dbReadyMiddleware.js';
import { authRateLimiter } from '../middleware/rateLimitMiddleware.js';
import { validateRequest } from '../middleware/validateMiddleware.js';
import { authenticate, requireOwner } from '../middleware/authMiddleware.js';
import { loginBodySchema } from '../validations/apiSchemas.js';

const router = Router();

// Public owner sign-in (No public registration route exists by design)
router.post(
  '/login',
  authRateLimiter,
  requireDbConnection,
  validateRequest({ body: loginBodySchema }),
  loginOwner
);

router.post('/logout', requireDbConnection, authenticate, logoutOwner);

router.get('/me', requireDbConnection, ...requireOwner, getCurrentOwner);

export default router;
