import mongoose from 'mongoose';
import { isValidIsoDateString } from '../utils/dateAndMoneyUtils.js';

export const MEETING_PURPOSES = [
  'Venue Tour',
  'Booking Discussion',
  'Custom Quotation',
  'Payment/Planning',
  'Other',
];

export const MEETING_STATUSES = [
  'pending',
  'approved',
  'rejected',
  'rescheduled',
  'completed',
  'cancelled',
];

const meetingSchema = new mongoose.Schema(
  {
    meetingCode: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    customerName: {
      type: String,
      required: [true, 'Customer name is required.'],
      trim: true,
      maxlength: 100,
    },
    phone: {
      type: String,
      required: [true, 'Customer phone is required.'],
      trim: true,
      maxlength: 20,
    },
    email: {
      type: String,
      required: [true, 'Customer email is required.'],
      lowercase: true,
      trim: true,
      maxlength: 150,
    },
    preferredDate: {
      type: String,
      required: true,
      validate: {
        validator: isValidIsoDateString,
        message: 'preferredDate must be YYYY-MM-DD.',
      },
    },
    preferredTimeSlot: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80,
    },
    scheduledDate: {
      type: String,
      default: null,
      validate: {
        validator: (v) => v === null || isValidIsoDateString(v),
        message: 'scheduledDate must be YYYY-MM-DD.',
      },
    },
    scheduledTimeSlot: {
      type: String,
      default: null,
      trim: true,
      maxlength: 80,
    },
    purpose: {
      type: String,
      enum: MEETING_PURPOSES,
      required: true,
    },
    message: {
      type: String,
      default: '',
      maxlength: 1000,
    },
    status: {
      type: String,
      enum: MEETING_STATUSES,
      default: 'pending',
    },
    ownerNotes: {
      type: String,
      default: null,
      maxlength: 1000,
    },
    rejectionReason: {
      type: String,
      default: null,
      maxlength: 500,
    },
    activeSlotLockKey: {
      type: String,
      default: null,
      select: false,
    },
    notificationsSent: {
      type: [String],
      default: [],
      select: false,
    },
  },
  {
    timestamps: true,
    collection: 'meetings',
    toJSON: {
      transform(_doc, ret) {
        delete ret.activeSlotLockKey;
        delete ret.notificationsSent;
        delete ret.__v;
        return ret;
      },
    },
  }
);

export function buildMeetingSlotLockKey(date, slot) {
  const cleanDate = String(date || '').trim();
  const cleanSlot = String(slot || '').trim();
  if (!cleanDate || !cleanSlot) return null;
  return `${cleanDate}|${cleanSlot}`;
}

// Prevent overlapping approved appointments on the same date & time slot (legacy partial index preserved)
meetingSchema.index(
  { scheduledDate: 1, scheduledTimeSlot: 1 },
  { unique: true, partialFilterExpression: { status: 'approved' } }
);
// Atomic slot exclusivity across pending, approved, and rescheduled meetings
meetingSchema.index(
  { activeSlotLockKey: 1 },
  {
    unique: true,
    name: 'uniq_meeting_active_slot_lock',
    partialFilterExpression: { activeSlotLockKey: { $type: 'string' } },
  }
);
meetingSchema.index({ status: 1, preferredDate: 1 });

export const Meeting =
  mongoose.models.Meeting || mongoose.model('Meeting', meetingSchema);
