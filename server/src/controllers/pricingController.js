import { PricingRule } from '../models/PricingRule.js';
import { AppError, asyncHandler } from '../middleware/errorMiddleware.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { calculateEventPricing } from '../services/pricingService.js';
import { recordAudit } from '../services/auditService.js';

export const listPublicPricingRules = asyncHandler(async (_req, res) => {
  const rules = await PricingRule.find({
    isActive: true,
    isPubliclyVisible: true,
  })
    .select(
      'name ruleType eventIds adjustmentType value daysOfWeek startDate endDate minDays priority'
    )
    .sort({ priority: -1, createdAt: 1 });

  return sendSuccess(res, {
    message: 'Public pricing rules retrieved.',
    data: { rules },
  });
});

export const calculatePriceEstimate = asyncHandler(async (req, res) => {
  const breakdown = await calculateEventPricing(req.body);
  return sendSuccess(res, {
    message: 'Price estimate calculated.',
    data: { breakdown },
  });
});

export const listAdminPricingRules = asyncHandler(async (_req, res) => {
  const rules = await PricingRule.find().sort({ priority: -1, createdAt: -1 });
  return sendSuccess(res, {
    message: 'All pricing rules retrieved.',
    data: { rules },
  });
});

export const createPricingRule = asyncHandler(async (req, res) => {
  const created = await PricingRule.create(req.body);

  await recordAudit({
    req,
    action: 'PRICING_RULE_CREATED',
    entityType: 'pricingRule',
    entityId: created._id,
    summary: `Created pricing rule "${created.name}" (${created.ruleType}).`,
  });

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Pricing rule created.',
    data: { rule: created },
  });
});

export const updatePricingRule = asyncHandler(async (req, res) => {
  const existing = await PricingRule.findById(req.params.id);
  if (!existing) {
    throw new AppError('Pricing rule not found.', 404, 'PRICING_RULE_NOT_FOUND');
  }

  Object.assign(existing, req.body);
  await existing.save();

  await recordAudit({
    req,
    action: 'PRICING_RULE_UPDATED',
    entityType: 'pricingRule',
    entityId: existing._id,
    summary: `Updated pricing rule "${existing.name}".`,
  });

  return sendSuccess(res, {
    message: 'Pricing rule updated.',
    data: { rule: existing },
  });
});

export const deletePricingRule = asyncHandler(async (req, res) => {
  const deleted = await PricingRule.findByIdAndDelete(req.params.id);
  if (!deleted) {
    throw new AppError('Pricing rule not found.', 404, 'PRICING_RULE_NOT_FOUND');
  }

  await recordAudit({
    req,
    action: 'PRICING_RULE_DELETED',
    entityType: 'pricingRule',
    entityId: req.params.id,
    summary: `Deleted pricing rule "${deleted.name}".`,
  });

  return sendSuccess(res, {
    message: 'Pricing rule deleted.',
  });
});
