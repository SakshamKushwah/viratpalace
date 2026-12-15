import { Router } from 'express';
import {
  createGalleryItem,
  deleteGalleryItem,
  listAdminGallery,
  listPublicGallery,
  updateGalleryItem,
} from '../controllers/galleryController.js';
import { requireDbConnection } from '../middleware/dbReadyMiddleware.js';
import { requireOwner } from '../middleware/authMiddleware.js';
import { validateRequest } from '../middleware/validateMiddleware.js';
import {
  galleryCreateBodySchema,
  galleryQuerySchema,
  galleryUpdateBodySchema,
  objectIdParamsSchema,
} from '../validations/apiSchemas.js';

const router = Router();

router.use(requireDbConnection);

router.get('/', validateRequest({ query: galleryQuerySchema }), listPublicGallery);
router.get('/admin', ...requireOwner, listAdminGallery);
router.post(
  '/',
  ...requireOwner,
  validateRequest({ body: galleryCreateBodySchema }),
  createGalleryItem
);
router.patch(
  '/:id',
  ...requireOwner,
  validateRequest({
    params: objectIdParamsSchema,
    body: galleryUpdateBodySchema,
  }),
  updateGalleryItem
);
router.delete(
  '/:id',
  ...requireOwner,
  validateRequest({ params: objectIdParamsSchema }),
  deleteGalleryItem
);

export default router;
