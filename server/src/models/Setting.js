import mongoose from 'mongoose';
import { isNonNegativeIntegerPaise } from '../utils/dateAndMoneyUtils.js';

const policySubSchema = new mongoose.Schema(
  {
    content: { type: String, default: null },
    updatedAt: { type: Date, default: null },
  },
  { _id: false }
);

const settingSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      default: 'main',
      unique: true,
      immutable: true,
    },
    venueName: {
      type: String,
      default: 'Virat Palace',
      trim: true,
    },
    tagline: {
      type: String,
      default: 'Where Every Celebration Becomes a Beautiful Memory.',
      trim: true,
    },
    address: {
      streetLandmark: { type: String, default: null, trim: true },
      locality: { type: String, default: 'Yaduvansh Nagar', trim: true },
      city: { type: String, default: 'Shikohabad', trim: true },
      state: { type: String, default: 'Uttar Pradesh', trim: true },
      country: { type: String, default: 'India', trim: true },
      pinCode: { type: String, default: null, trim: true },
      googleMapsEmbedUrl: { type: String, default: null, trim: true },
      googleMapsLink: { type: String, default: null, trim: true },
    },
    contact: {
      phone: { type: String, default: null, trim: true },
      whatsapp: { type: String, default: null, trim: true },
      email: { type: String, default: null, lowercase: true, trim: true },
      visitingHours: { type: String, default: null, trim: true },
      meetingTimeSlots: { type: [String], default: [] },
    },
    socialLinks: {
      instagram: { type: String, default: null, trim: true },
      facebook: { type: String, default: null, trim: true },
      youtube: { type: String, default: null, trim: true },
    },
    ownerPublicProfile: {
      name: { type: String, default: null, trim: true },
      designation: { type: String, default: 'Owner, Virat Palace', trim: true },
      bio: { type: String, default: null },
      photoUrl: { type: String, default: null },
      photoPublicId: { type: String, default: null, trim: true },
    },
    venueSpecs: {
      aboutStory: { type: String, default: null },
      hallCapacity: { type: String, default: null, trim: true },
      lawnCapacity: { type: String, default: null, trim: true },
      totalArea: { type: String, default: null, trim: true },
      totalRooms: { type: String, default: null, trim: true },
      parkingCapacity: { type: String, default: null, trim: true },
    },
    bookingConfig: {
      advancePaymentType: {
        type: String,
        enum: ['percentage', 'fixed'],
        default: 'percentage',
      },
      advancePercentage: {
        type: Number,
        default: null,
        min: 0,
        max: 100,
      },
      advanceFixedAmountPaise: {
        type: Number,
        default: null,
        validate: {
          validator: (v) => v === null || isNonNegativeIntegerPaise(v),
          message:
            'advanceFixedAmountPaise must be null or a non-negative integer in paise.',
        },
      },
      isAdvanceConfigured: { type: Boolean, default: false },
      taxPercentage: { type: Number, default: 0, min: 0, max: 100 },
      bookingHoldMinutes: { type: Number, default: 15, min: 5, max: 60 },
      minBookingNoticeDays: { type: Number, default: 10, min: 0, max: 365 },
      maxBookingAdvanceMonths: { type: Number, default: 18, min: 1, max: 36 },
      maxDaysPerBooking: { type: Number, default: 10, min: 1, max: 30 },
    },
    legalPolicies: {
      privacyPolicy: { type: policySubSchema, default: () => ({}) },
      termsAndConditions: { type: policySubSchema, default: () => ({}) },
      cancellationPolicy: { type: policySubSchema, default: () => ({}) },
    },
  },
  {
    timestamps: true,
    collection: 'settings',
    toJSON: {
      transform(_doc, ret) {
        delete ret.__v;
        return ret;
      },
    },
  }
);

export const Setting =
  mongoose.models.Setting || mongoose.model('Setting', settingSchema);
