import { Router } from 'express';
import {
  createAmenity,
  deleteAmenity,
  listAdminAmenities,
  listPublicAmenities,
  updateAmenity,
} from '../controllers/amenityController.js';
import { requireDbConnection } from '../middleware/dbReadyMiddleware.js';
import { requireOwner } from '../middleware/authMiddleware.js';
import { validateRequest } from '../middleware/validateMiddleware.js';
import {
  amenityCreateBodySchema,
  amenityQuerySchema,
  amenityUpdateBodySchema,
  objectIdParamsSchema,
} from '../validations/apiSchemas.js';

const router = Router();

router.use(requireDbConnection);

router.get(
  '/',
  validateRequest({ query: amenityQuerySchema }),
  listPublicAmenities
);
router.get('/admin', ...requireOwner, listAdminAmenities);
router.post(
  '/',
  ...requireOwner,
  validateRequest({ body: amenityCreateBodySchema }),
  createAmenity
);
router.patch(
  '/:id',
  ...requireOwner,
  validateRequest({
    params: objectIdParamsSchema,
    body: amenityUpdateBodySchema,
  }),
  updateAmenity
);
router.delete(
  '/:id',
  ...requireOwner,
  validateRequest({ params: objectIdParamsSchema }),
  deleteAmenity
);

export default router;
