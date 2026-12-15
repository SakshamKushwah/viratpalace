import { Event } from '../models/Event.js';
import { PricingRule } from '../models/PricingRule.js';
import { Amenity } from '../models/Amenity.js';
import { Setting } from '../models/Setting.js';
import { AppError } from '../middleware/errorMiddleware.js';
import {
  enumerateIsoDateRange,
  getDayOfWeekFromIso,
  paiseToRupees,
} from '../utils/dateAndMoneyUtils.js';

const RULE_PRECEDENCE = {
  special_date: 3,
  seasonal: 2,
  weekday_weekend: 1,
};

function computeAdjustmentPaise(basePaise, rule) {
  if (rule.adjustmentType === 'fixed_increase') return rule.value;
  if (rule.adjustmentType === 'fixed_decrease') return -rule.value;
  if (rule.adjustmentType === 'percentage_increase') {
    return Math.round((basePaise * rule.value) / 100);
  }
  if (rule.adjustmentType === 'percentage_decrease') {
    return -Math.round((basePaise * rule.value) / 100);
  }
  return 0;
}

function ruleMatchesDate(rule, isoDate, eventObjectId) {
  if (
    rule.eventIds?.length > 0 &&
    !rule.eventIds.some((id) => String(id) === String(eventObjectId))
  ) {
    return false;
  }

  if (rule.ruleType === 'weekday_weekend') {
    const dow = getDayOfWeekFromIso(isoDate);
    return rule.daysOfWeek.includes(dow);
  }

  if (rule.startDate && isoDate < rule.startDate) return false;
  if (rule.endDate && isoDate > rule.endDate) return false;
  return true;
}

export async function calculateEventPricing({
  eventId,
  startDate,
  endDate,
  selectedAmenities = [],
}) {
  const event = await Event.findOne({ _id: eventId, isActive: true });
  if (!event) {
    throw new AppError('Event category not found or inactive.', 404, 'EVENT_NOT_FOUND');
  }

  if (!event.isPriceConfigured || event.basePricePaise === null) {
    throw new AppError(
      `Pricing for "${event.name}" is to be configured by owner.`,
      422,
      'PRICING_NOT_CONFIGURED'
    );
  }

  const dates = enumerateIsoDateRange(startDate, endDate);
  if (dates.length === 0) {
    throw new AppError('Invalid celebration date range.', 400, 'INVALID_DATE_RANGE');
  }

  const settings = await Setting.findOne({ key: 'main' });
  const maxDays = settings?.bookingConfig?.maxDaysPerBooking ?? 10;
  if (dates.length > maxDays) {
    throw new AppError(
      `Bookings cannot exceed ${maxDays} consecutive days without a custom owner quotation.`,
      400,
      'MAX_DAYS_EXCEEDED'
    );
  }

  const activeRules = await PricingRule.find({ isActive: true });
  const dateRules = activeRules
    .filter((r) => r.ruleType !== 'discount')
    .sort((a, b) => {
      const precDiff =
        (RULE_PRECEDENCE[b.ruleType] || 0) - (RULE_PRECEDENCE[a.ruleType] || 0);
      if (precDiff !== 0) return precDiff;
      return (b.priority || 0) - (a.priority || 0);
    });

  const dailyBreakdown = dates.map((isoDate) => {
    const matching = dateRules.filter((r) =>
      ruleMatchesDate(r, isoDate, event._id)
    );
    const chosenRules = [];
    for (const rule of matching) {
      if (chosenRules.length === 0 || rule.isStackable) {
        chosenRules.push(rule);
      }
      if (chosenRules.length > 0 && !chosenRules[0].isStackable) {
        break;
      }
    }

    let dayDeltaPaise = 0;
    const appliedRules = chosenRules.map((rule) => {
      const adj = computeAdjustmentPaise(event.basePricePaise, rule);
      dayDeltaPaise += adj;
      return {
        ruleId: rule._id,
        name: rule.name,
        adjustmentPaise: adj,
      };
    });

    const dayTotalPaise = Math.max(0, event.basePricePaise + dayDeltaPaise);
    return {
      date: isoDate,
      basePricePaise: event.basePricePaise,
      appliedRules,
      dayTotalPaise,
    };
  });

  const baseSubtotalPaise = dailyBreakdown.reduce(
    (sum, d) => sum + d.dayTotalPaise,
    0
  );

  // Evaluate selected amenities
  let amenitiesTotalPaise = 0;
  const itemizedAmenities = [];

  if (selectedAmenities.length > 0) {
    // Normalize and merge duplicate amenityIds
    const mergedRequests = new Map();
    for (const item of selectedAmenities) {
      const key = String(item.amenityId);
      const prevQty = mergedRequests.get(key) || 0;
      mergedRequests.set(key, prevQty + (item.quantity || 1));
    }

    const amenityIds = Array.from(mergedRequests.keys());
    const dbAmenities = await Amenity.find({
      _id: { $in: amenityIds },
      isActive: true,
    });
    const amenityMap = new Map(dbAmenities.map((a) => [String(a._id), a]));

    for (const [amenityKey, qty] of mergedRequests.entries()) {
      const amenity = amenityMap.get(amenityKey);
      if (!amenity) {
        throw new AppError(
          `Selected facility (${amenityKey}) was not found or is inactive.`,
          400,
          'AMENITY_NOT_FOUND'
        );
      }
      if (
        !amenity.isSelectableInBooking ||
        amenity.availabilityStatus === 'unavailable'
      ) {
        throw new AppError(
          `Facility "${amenity.name}" is not available for online selection.`,
          400,
          'AMENITY_NOT_SELECTABLE'
        );
      }
      if (
        amenity.quantity !== null &&
        amenity.quantity !== undefined &&
        qty > amenity.quantity
      ) {
        throw new AppError(
          `Requested quantity (${qty}) for "${amenity.name}" exceeds available stock (${amenity.quantity}).`,
          400,
          'AMENITY_QUANTITY_EXCEEDED'
        );
      }
      if (
        amenity.chargeType !== 'included' &&
        (!amenity.isChargeConfigured || amenity.additionalChargePaise === null)
      ) {
        throw new AppError(
          `Additional charge for "${amenity.name}" is to be configured by owner.`,
          422,
          'AMENITY_PRICE_NOT_CONFIGURED'
        );
      }

      const unitPricePaise =
        amenity.chargeType === 'included' ? 0 : amenity.additionalChargePaise;
      let subtotalPaise = 0;
      if (amenity.chargeType === 'flat') {
        subtotalPaise = unitPricePaise;
      } else if (amenity.chargeType === 'per_day') {
        subtotalPaise = unitPricePaise * dates.length;
      } else if (amenity.chargeType === 'per_unit') {
        subtotalPaise = unitPricePaise * qty;
      }

      amenitiesTotalPaise += subtotalPaise;
      itemizedAmenities.push({
        amenityId: amenity._id,
        nameSnapshot: amenity.name,
        quantity: qty,
        chargeType: amenity.chargeType,
        unitPricePaise,
        subtotalPaise,
      });
    }
  }

  // Evaluate automatic discount rules
  const discountRules = activeRules.filter(
    (r) =>
      r.ruleType === 'discount' &&
      dates.length >= (r.minDays || 1) &&
      ruleMatchesDate(r, startDate, event._id)
  );
  let discountAmountPaise = 0;
  for (const rule of discountRules) {
    const raw = Math.abs(computeAdjustmentPaise(baseSubtotalPaise, rule));
    discountAmountPaise += raw;
    if (!rule.isStackable) break;
  }
  const preTaxPaise = Math.max(
    0,
    baseSubtotalPaise + amenitiesTotalPaise - discountAmountPaise
  );
  discountAmountPaise = Math.min(
    discountAmountPaise,
    baseSubtotalPaise + amenitiesTotalPaise
  );

  const taxPct = settings?.bookingConfig?.taxPercentage ?? 0;
  const taxAmountPaise = Math.round((preTaxPaise * taxPct) / 100);
  const totalAmountPaise = preTaxPaise + taxAmountPaise;

  const isAdvanceConfigured = Boolean(
    settings?.bookingConfig?.isAdvanceConfigured
  );
  let advanceAmountPaise = null;
  let remainingBalancePaise = null;

  if (isAdvanceConfigured) {
    if (
      settings.bookingConfig.advancePaymentType === 'fixed' &&
      settings.bookingConfig.advanceFixedAmountPaise !== null
    ) {
      advanceAmountPaise = Math.min(
        totalAmountPaise,
        settings.bookingConfig.advanceFixedAmountPaise
      );
    } else if (settings.bookingConfig.advancePercentage !== null) {
      advanceAmountPaise = Math.round(
        (totalAmountPaise * settings.bookingConfig.advancePercentage) / 100
      );
    }
    if (advanceAmountPaise !== null) {
      remainingBalancePaise = totalAmountPaise - advanceAmountPaise;
    }
  }

  return {
    event: {
      id: event._id,
      name: event.name,
      slug: event.slug,
    },
    startDate,
    endDate,
    totalDays: dates.length,
    currency: 'INR',
    dailyBreakdown,
    selectedAmenities: itemizedAmenities,
    baseSubtotalPaise,
    amenitiesTotalPaise,
    discountAmountPaise,
    taxAmountPaise,
    totalAmountPaise,
    totalAmountRupees: paiseToRupees(totalAmountPaise),
    isAdvanceConfigured,
    advanceAmountPaise,
    advanceAmountRupees: paiseToRupees(advanceAmountPaise),
    remainingBalancePaise,
    remainingBalanceRupees: paiseToRupees(remainingBalancePaise),
  };
}
