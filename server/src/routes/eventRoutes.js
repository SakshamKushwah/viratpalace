import { Router } from 'express';
import {
  createEvent,
  deleteEvent,
  listAdminEvents,
  listPublicEvents,
  updateEvent,
} from '../controllers/eventController.js';
import { requireDbConnection } from '../middleware/dbReadyMiddleware.js';
import { requireOwner } from '../middleware/authMiddleware.js';
import { validateRequest } from '../middleware/validateMiddleware.js';
import {
  eventCreateBodySchema,
  eventUpdateBodySchema,
  objectIdParamsSchema,
} from '../validations/apiSchemas.js';

const router = Router();

router.use(requireDbConnection);

router.get('/', listPublicEvents);
router.get('/admin', ...requireOwner, listAdminEvents);
router.post(
  '/',
  ...requireOwner,
  validateRequest({ body: eventCreateBodySchema }),
  createEvent
);
router.patch(
  '/:id',
  ...requireOwner,
  validateRequest({ params: objectIdParamsSchema, body: eventUpdateBodySchema }),
  updateEvent
);
router.delete(
  '/:id',
  ...requireOwner,
  validateRequest({ params: objectIdParamsSchema }),
  deleteEvent
);

export default router;
