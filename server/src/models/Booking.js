import mongoose from 'mongoose';
import {
  isNonNegativeIntegerPaise,
  isValidIsoDateString,
} from '../utils/dateAndMoneyUtils.js';

export const BOOKING_STATUSES = [
  'pending_hold',
  'payment_failed',
  'confirmed',
  'rejected',
  'cancelled',
  'expired',
  'expired_conflict',
  'completed',
];

export const BOOKING_PAYMENT_STATUSES = [
  'unpaid',
  'pending',
  'failed',
  'advance_paid',
  'fully_paid',
  'refund_pending',
  'refunded',
];

const selectedAmenitySubSchema = new mongoose.Schema(
  {
    amenityId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Amenity',
      required: true,
    },
    nameSnapshot: { type: String, required: true, trim: true },
    quantity: { type: Number, required: true, min: 1 },
    chargeType: { type: String, required: true },
    unitPricePaise: {
      type: Number,
      required: true,
      validate: {
        validator: isNonNegativeIntegerPaise,
        message: 'unitPricePaise must be a non-negative integer in paise.',
      },
    },
    subtotalPaise: {
      type: Number,
      required: true,
      validate: {
        validator: isNonNegativeIntegerPaise,
        message: 'subtotalPaise must be a non-negative integer in paise.',
      },
    },
  },
  { _id: false }
);

const dailyBreakdownSubSchema = new mongoose.Schema(
  {
    date: { type: String, required: true },
    basePricePaise: {
      type: Number,
      required: true,
      validate: isNonNegativeIntegerPaise,
    },
    appliedRules: {
      type: [
        {
          ruleId: { type: mongoose.Schema.Types.ObjectId, ref: 'PricingRule' },
          name: String,
          adjustmentPaise: Number,
        },
      ],
      default: [],
    },
    dayTotalPaise: {
      type: Number,
      required: true,
      validate: isNonNegativeIntegerPaise,
    },
  },
  { _id: false }
);

const bookingSchema = new mongoose.Schema(
  {
    bookingCode: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    source: {
      type: String,
      enum: ['online', 'owner_manual'],
      default: 'online',
    },
    customer: {
      fullName: { type: String, required: true, trim: true, maxlength: 100 },
      mobile: { type: String, required: true, trim: true, maxlength: 20 },
      email: {
        type: String,
        required: true,
        lowercase: true,
        trim: true,
        maxlength: 150,
      },
    },
    eventId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Event',
      required: true,
    },
    eventNameSnapshot: {
      type: String,
      required: true,
      trim: true,
    },
    startDate: {
      type: String,
      required: true,
      validate: {
        validator: isValidIsoDateString,
        message: 'startDate must be YYYY-MM-DD.',
      },
    },
    endDate: {
      type: String,
      required: true,
      validate: {
        validator: isValidIsoDateString,
        message: 'endDate must be YYYY-MM-DD.',
      },
    },
    totalDays: {
      type: Number,
      required: true,
      min: 1,
    },
    expectedGuests: {
      type: Number,
      required: true,
      min: 1,
    },
    selectedAmenities: {
      type: [selectedAmenitySubSchema],
      default: [],
    },
    additionalRequirements: {
      type: String,
      default: '',
      maxlength: 1000,
    },
    customerMessage: {
      type: String,
      default: '',
      maxlength: 1000,
    },
    // All monetary fields strictly stored as integer paise
    pricing: {
      dailyBreakdown: { type: [dailyBreakdownSubSchema], default: [] },
      baseSubtotalPaise: {
        type: Number,
        required: true,
        validate: isNonNegativeIntegerPaise,
      },
      amenitiesTotalPaise: {
        type: Number,
        default: 0,
        validate: isNonNegativeIntegerPaise,
      },
      discountAmountPaise: {
        type: Number,
        default: 0,
        validate: isNonNegativeIntegerPaise,
      },
      taxAmountPaise: {
        type: Number,
        default: 0,
        validate: isNonNegativeIntegerPaise,
      },
      isCustomQuotation: { type: Boolean, default: false },
      customQuotationNote: { type: String, default: null },
      totalAmountPaise: {
        type: Number,
        required: true,
        validate: isNonNegativeIntegerPaise,
      },
      advanceAmountPaise: {
        type: Number,
        required: true,
        validate: isNonNegativeIntegerPaise,
      },
      amountPaidPaise: {
        type: Number,
        default: 0,
        validate: isNonNegativeIntegerPaise,
      },
      remainingBalancePaise: {
        type: Number,
        required: true,
        validate: isNonNegativeIntegerPaise,
      },
    },
    status: {
      type: String,
      enum: BOOKING_STATUSES,
      default: 'pending_hold',
    },
    paymentStatus: {
      type: String,
      enum: BOOKING_PAYMENT_STATUSES,
      default: 'unpaid',
    },
    holdExpiresAt: {
      type: Date,
      default: null,
    },
    ownerNotes: {
      type: String,
      default: null,
      maxlength: 1000,
    },
    cancellationReason: {
      type: String,
      default: null,
      maxlength: 500,
    },
    rejectionReason: {
      type: String,
      default: null,
      maxlength: 500,
    },
    confirmedAt: {
      type: Date,
      default: null,
    },
    cancelledAt: {
      type: Date,
      default: null,
    },
    notificationsSent: {
      type: [String],
      default: [],
      select: false,
    },
  },
  {
    timestamps: true,
    collection: 'bookings',
    toJSON: {
      transform(_doc, ret) {
        delete ret.notificationsSent;
        delete ret.__v;
        return ret;
      },
    },
  }
);

bookingSchema.index({ status: 1, holdExpiresAt: 1 });
bookingSchema.index({ startDate: 1, endDate: 1 });
bookingSchema.index({ 'customer.mobile': 1 });
bookingSchema.index({ 'customer.email': 1 });

export const Booking =
  mongoose.models.Booking || mongoose.model('Booking', bookingSchema);
