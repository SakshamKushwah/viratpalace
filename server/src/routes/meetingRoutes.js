import { Router } from 'express';
import {
  createPublicMeetingRequest,
  getPublicAvailableMeetingSlots,
  listAdminMeetings,
  updateMeetingStatus,
} from '../controllers/meetingController.js';
import { requireDbConnection } from '../middleware/dbReadyMiddleware.js';
import { requireOwner } from '../middleware/authMiddleware.js';
import { meetingCreateRateLimiter } from '../middleware/rateLimitMiddleware.js';
import { validateRequest } from '../middleware/validateMiddleware.js';
import {
  meetingCreateBodySchema,
  meetingListQuerySchema,
  meetingSlotsQuerySchema,
  meetingStatusUpdateBodySchema,
  objectIdParamsSchema,
} from '../validations/apiSchemas.js';

const router = Router();

router.use(requireDbConnection);

router.get(
  '/available-slots',
  validateRequest({ query: meetingSlotsQuerySchema }),
  getPublicAvailableMeetingSlots
);

router.post(
  '/',
  meetingCreateRateLimiter,
  validateRequest({ body: meetingCreateBodySchema }),
  createPublicMeetingRequest
);

router.get(
  '/',
  ...requireOwner,
  validateRequest({ query: meetingListQuerySchema }),
  listAdminMeetings
);
router.patch(
  '/:id/status',
  ...requireOwner,
  validateRequest({
    params: objectIdParamsSchema,
    body: meetingStatusUpdateBodySchema,
  }),
  updateMeetingStatus
);

export default router;
