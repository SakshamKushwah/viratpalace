import mongoose from 'mongoose';
import { isNonNegativeIntegerPaise } from '../utils/dateAndMoneyUtils.js';

export const PAYMENT_MODES = [
  'razorpay',
  'cash',
  'upi_offline',
  'bank_transfer',
];

export const PAYMENT_TYPES = ['advance', 'balance', 'full', 'refund'];

export const PAYMENT_STATUSES = [
  'created',
  'authorized',
  'captured',
  'failed',
  'cancelled',
  'expired',
  'refund_required',
  'refunded',
];

const paymentSchema = new mongoose.Schema(
  {
    bookingId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Booking',
      required: true,
    },
    bookingCode: {
      type: String,
      required: true,
      trim: true,
    },
    paymentMode: {
      type: String,
      enum: PAYMENT_MODES,
      default: 'razorpay',
    },
    paymentType: {
      type: String,
      enum: PAYMENT_TYPES,
      default: 'advance',
    },
    // Stored strictly as integer paise
    amountPaise: {
      type: Number,
      required: true,
      validate: {
        validator: isNonNegativeIntegerPaise,
        message: 'amountPaise must be a non-negative integer in paise.',
      },
    },
    currency: {
      type: String,
      default: 'INR',
      uppercase: true,
      trim: true,
    },
    gatewayOrderId: {
      type: String,
      trim: true,
    },
    gatewayPaymentId: {
      type: String,
      trim: true,
    },
    gatewaySignature: {
      type: String,
      default: null,
      select: false,
    },
    gatewayMethod: {
      type: String,
      default: null,
      trim: true,
      maxlength: 60,
    },
    webhookEventsProcessed: {
      type: [String],
      default: [],
    },
    status: {
      type: String,
      enum: PAYMENT_STATUSES,
      default: 'created',
    },
    failureReason: {
      type: String,
      default: null,
      maxlength: 500,
    },
    paidAt: {
      type: Date,
      default: null,
    },
    recordedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    notes: {
      type: String,
      default: null,
      maxlength: 500,
    },
  },
  {
    timestamps: true,
    collection: 'payments',
    toJSON: {
      transform(_doc, ret) {
        delete ret.gatewaySignature;
        delete ret.__v;
        return ret;
      },
    },
  }
);

paymentSchema.index({ bookingId: 1, createdAt: -1 });
paymentSchema.index({ gatewayOrderId: 1 }, { unique: true, sparse: true });
paymentSchema.index({ gatewayPaymentId: 1 }, { unique: true, sparse: true });

export const Payment =
  mongoose.models.Payment || mongoose.model('Payment', paymentSchema);
