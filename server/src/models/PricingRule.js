import mongoose from 'mongoose';
import {
  isNonNegativeIntegerPaise,
  isValidIsoDateString,
} from '../utils/dateAndMoneyUtils.js';

export const PRICING_RULE_TYPES = [
  'weekday_weekend',
  'seasonal',
  'special_date',
  'discount',
];

export const PRICING_ADJUSTMENT_TYPES = [
  'fixed_increase',
  'fixed_decrease',
  'percentage_increase',
  'percentage_decrease',
];

const pricingRuleSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Pricing rule name is required.'],
      trim: true,
      maxlength: 120,
    },
    ruleType: {
      type: String,
      enum: PRICING_RULE_TYPES,
      required: true,
    },
    // Empty array means rule applies to all event categories
    eventIds: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Event' }],
      default: [],
    },
    adjustmentType: {
      type: String,
      enum: PRICING_ADJUSTMENT_TYPES,
      required: true,
    },
    // For fixed_* adjustments: integer paise. For percentage_*: number between 0 and 100.
    value: {
      type: Number,
      required: true,
      min: 0,
      validate: {
        validator(v) {
          if (this.adjustmentType?.startsWith('fixed_')) {
            return isNonNegativeIntegerPaise(v);
          }
          return typeof v === 'number' && v >= 0 && v <= 100;
        },
        message:
          'Fixed adjustments must be non-negative integer paise; percentage adjustments must be between 0 and 100.',
      },
    },
    daysOfWeek: {
      type: [Number],
      default: [],
      validate: {
        validator: (arr) =>
          arr.every((d) => Number.isInteger(d) && d >= 0 && d <= 6),
        message: 'daysOfWeek values must be integers between 0 (Sun) and 6 (Sat).',
      },
    },
    startDate: {
      type: String,
      default: null,
      validate: {
        validator: (v) => v === null || isValidIsoDateString(v),
        message: 'startDate must be YYYY-MM-DD.',
      },
    },
    endDate: {
      type: String,
      default: null,
      validate: {
        validator: (v) => v === null || isValidIsoDateString(v),
        message: 'endDate must be YYYY-MM-DD.',
      },
    },
    minDays: {
      type: Number,
      default: 1,
      min: 1,
    },
    priority: {
      type: Number,
      default: 10,
    },
    isStackable: {
      type: Boolean,
      default: false,
    },
    isPubliclyVisible: {
      type: Boolean,
      default: true,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
    collection: 'pricingRules',
    toJSON: {
      transform(_doc, ret) {
        delete ret.__v;
        return ret;
      },
    },
  }
);

pricingRuleSchema.index({ isActive: 1, ruleType: 1, startDate: 1, endDate: 1 });

export const PricingRule =
  mongoose.models.PricingRule ||
  mongoose.model('PricingRule', pricingRuleSchema);
