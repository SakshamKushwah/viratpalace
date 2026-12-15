import mongoose from 'mongoose';
import { isNonNegativeIntegerPaise } from '../utils/dateAndMoneyUtils.js';

const eventSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Event name is required.'],
      unique: true,
      trim: true,
      maxlength: 100,
    },
    slug: {
      type: String,
      required: [true, 'Event slug is required.'],
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 100,
    },
    eyebrow: {
      type: String,
      default: null,
      trim: true,
      maxlength: 100,
    },
    description: {
      type: String,
      required: [true, 'Event description is required.'],
      trim: true,
      maxlength: 1000,
    },
    highlights: {
      type: [String],
      default: [],
    },
    // Stored as integer paise; null indicates "To be configured by owner"
    basePricePaise: {
      type: Number,
      default: null,
      validate: {
        validator: (v) => v === null || isNonNegativeIntegerPaise(v),
        message: 'basePricePaise must be null or a non-negative integer in paise.',
      },
    },
    isPriceConfigured: {
      type: Boolean,
      default: false,
    },
    defaultCapacity: {
      type: Number,
      default: null,
      min: [1, 'Default capacity must be at least 1.'],
    },
    coverImageUrl: {
      type: String,
      default: null,
    },
    coverImagePublicId: {
      type: String,
      default: null,
      trim: true,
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
    toJSON: {
      transform(_doc, ret) {
        delete ret.__v;
        return ret;
      },
    },
  }
);

eventSchema.index({ isActive: 1, displayOrder: 1 });

export const Event =
  mongoose.models.Event || mongoose.model('Event', eventSchema);
