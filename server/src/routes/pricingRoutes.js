import { Router } from 'express';
import {
  calculatePriceEstimate,
  createPricingRule,
  deletePricingRule,
  listAdminPricingRules,
  listPublicPricingRules,
  updatePricingRule,
} from '../controllers/pricingController.js';
import { requireDbConnection } from '../middleware/dbReadyMiddleware.js';
import { requireOwner } from '../middleware/authMiddleware.js';
import { validateRequest } from '../middleware/validateMiddleware.js';
import {
  objectIdParamsSchema,
  pricingCalculateBodySchema,
  pricingRuleCreateBodySchema,
  pricingRuleUpdateBodySchema,
} from '../validations/apiSchemas.js';

const router = Router();

router.use(requireDbConnection);

router.get('/rules/public', listPublicPricingRules);
router.post(
  '/calculate',
  validateRequest({ body: pricingCalculateBodySchema }),
  calculatePriceEstimate
);

router.get('/rules', ...requireOwner, listAdminPricingRules);
router.post(
  '/rules',
  ...requireOwner,
  validateRequest({ body: pricingRuleCreateBodySchema }),
  createPricingRule
);
router.patch(
  '/rules/:id',
  ...requireOwner,
  validateRequest({
    params: objectIdParamsSchema,
    body: pricingRuleUpdateBodySchema,
  }),
  updatePricingRule
);
router.delete(
  '/rules/:id',
  ...requireOwner,
  validateRequest({ params: objectIdParamsSchema }),
  deletePricingRule
);

export default router;
