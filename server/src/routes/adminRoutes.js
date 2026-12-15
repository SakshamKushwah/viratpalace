import { Router } from 'express';
import {
  getAdminOverview,
  listAdminCustomers,
} from '../controllers/adminController.js';
import { requireDbConnection } from '../middleware/dbReadyMiddleware.js';
import { requireOwner } from '../middleware/authMiddleware.js';
import { validateRequest } from '../middleware/validateMiddleware.js';
import { customerListQuerySchema } from '../validations/apiSchemas.js';

const router = Router();

router.use(requireDbConnection);
router.use(...requireOwner);

router.get('/overview', getAdminOverview);
router.get(
  '/customers',
  validateRequest({ query: customerListQuerySchema }),
  listAdminCustomers
);

export default router;
