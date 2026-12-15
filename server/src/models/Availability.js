import mongoose from 'mongoose';
import { isValidIsoDateString } from '../utils/dateAndMoneyUtils.js';

export const AVAILABILITY_STATUSES = ['booked', 'temporary_hold', 'blocked'];

const availabilitySchema = new mongoose.Schema(
  {
    date: {
      type: String,
      required: [true, 'Calendar date (YYYY-MM-DD) is required.'],
      unique: true,
      validate: {
        validator: isValidIsoDateString,
        message: 'date must be a valid YYYY-MM-DD string.',
      },
    },
    status: {
      type: String,
      enum: AVAILABILITY_STATUSES,
      required: true,
    },
    bookingId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Booking',
      default: null,
    },
    holdExpiresAt: {
      type: Date,
      default: null,
    },
    blockReason: {
      type: String,
      default: null,
      trim: true,
      maxlength: 300,
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  {
    timestamps: true,
    collection: 'availability',
    toJSON: {
      transform(_doc, ret) {
        delete ret.__v;
        return ret;
      },
    },
  }
);

availabilitySchema.index({ bookingId: 1 });
availabilitySchema.index({ status: 1, holdExpiresAt: 1 });

export const Availability =
  mongoose.models.Availability ||
  mongoose.model('Availability', availabilitySchema);
