import mongoose from 'mongoose';
import { isNonNegativeIntegerPaise } from '../utils/dateAndMoneyUtils.js';

export const AMENITY_CATEGORIES = [
  'Sofas',
  'Chairs',
  'Tables',
  'Blankets',
  'Mattresses',
  'Kitchen Equipment',
  'Rooms',
  'AC and Fans',
  'Parking',
  'Other facilities',
];

export const AMENITY_CHARGE_TYPES = [
  'included',
  'flat',
  'per_day',
  'per_unit',
];

export const AMENITY_AVAILABILITY_STATUSES = [
  'available',
  'limited',
  'unavailable',
];

const amenitySchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Facility name is required.'],
      trim: true,
      maxlength: 120,
    },
    slug: {
      type: String,
      required: [true, 'Facility slug is required.'],
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 120,
    },
    category: {
      type: String,
      enum: AMENITY_CATEGORIES,
      required: [true, 'Facility category is required.'],
    },
    description: {
      type: String,
      required: [true, 'Facility description is required.'],
      trim: true,
      maxlength: 1000,
    },
    // null indicates "To be configured by owner"
    quantity: {
      type: Number,
      default: null,
      validate: {
        validator: (v) => v === null || (Number.isInteger(v) && v >= 0),
        message: 'quantity must be null or a non-negative integer.',
      },
    },
    unitLabel: {
      type: String,
      default: 'units',
      trim: true,
      maxlength: 40,
    },
    imageUrls: {
      type: [String],
      default: [],
    },
    imageAssets: {
      type: [
        {
          url: { type: String, required: true, trim: true },
          publicId: { type: String, default: null, trim: true },
        },
      ],
      default: [],
    },
    availabilityStatus: {
      type: String,
      enum: AMENITY_AVAILABILITY_STATUSES,
      default: 'available',
    },
    chargeType: {
      type: String,
      enum: AMENITY_CHARGE_TYPES,
      default: 'included',
    },
    // Stored as integer paise; null indicates "To be configured by owner"
    additionalChargePaise: {
      type: Number,
      default: null,
      validate: {
        validator: (v) => v === null || isNonNegativeIntegerPaise(v),
        message:
          'additionalChargePaise must be null or a non-negative integer in paise.',
      },
    },
    isChargeConfigured: {
      type: Boolean,
      default: false,
    },
    isSelectableInBooking: {
      type: Boolean,
      default: false,
    },
    displayOrder: {
      type: Number,
      default: 0,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
    collection: 'amenities',
    toJSON: {
      transform(_doc, ret) {
        delete ret.__v;
        return ret;
      },
    },
  }
);

amenitySchema.index({ isActive: 1, category: 1, displayOrder: 1 });

export const Amenity =
  mongoose.models.Amenity || mongoose.model('Amenity', amenitySchema);
