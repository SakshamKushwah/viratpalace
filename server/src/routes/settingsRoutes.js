import { Router } from 'express';
import {
  getAdminSettings,
  getPublicSettings,
  updateAdminSettings,
} from '../controllers/settingsController.js';
import { requireDbConnection } from '../middleware/dbReadyMiddleware.js';
import { requireOwner } from '../middleware/authMiddleware.js';
import { validateRequest } from '../middleware/validateMiddleware.js';
import { settingsUpdateBodySchema } from '../validations/apiSchemas.js';

const router = Router();

router.use(requireDbConnection);

router.get('/public', getPublicSettings);
router.get('/', ...requireOwner, getAdminSettings);
router.patch(
  '/',
  ...requireOwner,
  validateRequest({ body: settingsUpdateBodySchema }),
  updateAdminSettings
);

export default router;
