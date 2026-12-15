import { Booking } from '../models/Booking.js';
import { Payment } from '../models/Payment.js';
import { Availability } from '../models/Availability.js';
import { Setting } from '../models/Setting.js';
import { env } from '../config/env.js';
import {
  getPublicRazorpayKeyId,
  getRazorpayClient,
} from '../config/razorpay.js';
import { AppError } from '../middleware/errorMiddleware.js';
import {
  verifyRazorpayPaymentSignature,
  verifyRazorpayWebhookSignature,
} from '../utils/cryptoUtils.js';
import {
  enumerateIsoDateRange,
  formatIstDateTime,
} from '../utils/dateAndMoneyUtils.js';
import {
  expireStaleBookingHolds,
  serializeBookingWithIst,
} from './bookingService.js';
import { recordAudit } from './auditService.js';
import {
  scheduleNotificationTask,
  sendBookingConfirmedNotifications,
  sendPaymentFailedNotifications,
} from './emailService.js';

export function serializePaymentWithIst(paymentDoc) {
  const raw =
    typeof paymentDoc.toJSON === 'function' ? paymentDoc.toJSON() : paymentDoc;
  const clean = { ...raw };
  delete clean.gatewaySignature;
  return {
    ...clean,
    paidAtIst: clean.paidAt ? formatIstDateTime(clean.paidAt) : null,
    createdAtIst: clean.createdAt ? formatIstDateTime(clean.createdAt) : null,
  };
}

function getEffectiveKeySecret(razorpayClient) {
  return razorpayClient?.keySecret || env.RAZORPAY_KEY_SECRET;
}

/**
 * Atomically transitions a booking + its dates to `confirmed` / `booked`
 * ONLY after cryptographic signature + amount verification succeeds.
 * Handles late-payment-after-hold-expiry safely without ever double-booking.
 */
async function finalizeCapturedPaymentOnBooking({
  booking,
  payment,
  gatewayPaymentId,
  gatewaySignature = null,
  gatewayMethod = null,
  dedupEventKey = null,
  sourceLabel = 'client_verify',
  req = null,
}) {
  const now = new Date();
  const wasHoldExpired =
    booking.status === 'expired' ||
    (booking.holdExpiresAt && new Date(booking.holdExpiresAt) <= now);

  // Atomic CAS guard on Payment so concurrent /verify + webhook cannot double-credit amountPaidPaise
  const updatedPayment = await Payment.findOneAndUpdate(
    {
      _id: payment._id,
      status: { $nin: ['captured', 'refund_required', 'refunded'] },
    },
    {
      $set: {
        gatewayPaymentId,
        ...(gatewaySignature ? { gatewaySignature } : {}),
        ...(gatewayMethod ? { gatewayMethod } : {}),
        paidAt: now,
        status: 'captured',
      },
      ...(dedupEventKey
        ? { $addToSet: { webhookEventsProcessed: dedupEventKey } }
        : {}),
    },
    { new: true }
  );

  if (!updatedPayment) {
    // Already finalized by concurrent verify or webhook
    if (dedupEventKey) {
      await Payment.updateOne(
        { _id: payment._id },
        { $addToSet: { webhookEventsProcessed: dedupEventKey } }
      );
    }
    const freshBooking = await Booking.findById(booking._id);
    const freshPayment = await Payment.findById(payment._id);
    return {
      booking: serializeBookingWithIst(freshBooking, {
        isOnlinePaymentEnabled: Boolean(getPublicRazorpayKeyId()),
      }),
      payment: serializePaymentWithIst(freshPayment),
      alreadyVerified: true,
      conflictAfterExpiry: freshBooking.status === 'expired_conflict',
    };
  }

  const dates = enumerateIsoDateRange(booking.startDate, booking.endDate);
  await Availability.createIndexes();

  // Check if any date in [startDate, endDate] is occupied by ANOTHER booking or manual block
  const foreignLocks = await Availability.find({
    date: { $in: dates },
    $or: [{ bookingId: null }, { bookingId: { $ne: booking._id } }],
  })
    .select('date status -_id')
    .lean();

  if (foreignLocks.length > 0) {
    // Hold expired and another customer/owner took the dates — NEVER double-book!
    updatedPayment.status = 'refund_required';
    updatedPayment.notes =
      'Payment captured after temporary hold expired and dates became unavailable. Refund required by owner.';
    await updatedPayment.save();

    await Availability.deleteMany({ bookingId: booking._id });

    booking.status = 'expired_conflict';
    booking.paymentStatus = 'refund_pending';
    booking.holdExpiresAt = null;
    await booking.save();

    await recordAudit({
      req,
      actorType: sourceLabel === 'webhook' ? 'system' : 'public_request',
      action: 'PAYMENT_CAPTURED_AFTER_EXPIRY_CONFLICT',
      entityType: 'booking',
      entityId: booking._id,
      summary: `Late payment ${gatewayPaymentId} captured after hold expired on ${booking.bookingCode}, but dates are now unavailable. Flagged for refund.`,
      metadata: {
        bookingCode: booking.bookingCode,
        gatewayOrderId: updatedPayment.gatewayOrderId,
        gatewayPaymentId,
        amountPaise: updatedPayment.amountPaise,
        conflictingDates: foreignLocks.map((d) => d.date),
      },
    });

    return {
      booking: serializeBookingWithIst(booking, {
        isOnlinePaymentEnabled: Boolean(getPublicRazorpayKeyId()),
      }),
      payment: serializePaymentWithIst(updatedPayment),
      alreadyVerified: false,
      conflictAfterExpiry: true,
    };
  }

  // Upgrade or recover all celebration dates to `booked`
  const bulkOps = dates.map((isoDate) => ({
    updateOne: {
      filter: {
        date: isoDate,
        bookingId: booking._id,
      },
      update: {
        $set: {
          date: isoDate,
          status: 'booked',
          bookingId: booking._id,
          holdExpiresAt: null,
          blockReason: null,
        },
      },
      upsert: true,
    },
  }));

  try {
    await Availability.bulkWrite(bulkOps, { ordered: true });
  } catch (err) {
    if (err?.code === 11000) {
      // Concurrent date race after expiry — roll back any newly upserted booked dates and flag refund
      await Availability.deleteMany({ bookingId: booking._id });
      updatedPayment.status = 'refund_required';
      updatedPayment.notes =
        'Concurrent date conflict after hold expiry during payment capture. Refund required by owner.';
      await updatedPayment.save();

      booking.status = 'expired_conflict';
      booking.paymentStatus = 'refund_pending';
      booking.holdExpiresAt = null;
      await booking.save();

      return {
        booking: serializeBookingWithIst(booking, {
          isOnlinePaymentEnabled: Boolean(getPublicRazorpayKeyId()),
        }),
        payment: serializePaymentWithIst(updatedPayment),
        alreadyVerified: false,
        conflictAfterExpiry: true,
      };
    }
    throw err;
  }

  const nextPaidPaise = Math.min(
    booking.pricing.totalAmountPaise,
    (booking.pricing.amountPaidPaise || 0) + updatedPayment.amountPaise
  );
  booking.pricing.amountPaidPaise = nextPaidPaise;
  booking.pricing.remainingBalancePaise =
    booking.pricing.totalAmountPaise - nextPaidPaise;
  booking.status = 'confirmed';
  booking.paymentStatus =
    booking.pricing.remainingBalancePaise === 0 ? 'fully_paid' : 'advance_paid';
  booking.holdExpiresAt = null;
  if (!booking.confirmedAt) {
    booking.confirmedAt = now;
  }
  await booking.save();

  await recordAudit({
    req,
    actorType: sourceLabel === 'webhook' ? 'system' : 'public_request',
    action: wasHoldExpired
      ? 'PAYMENT_CAPTURED_HOLD_RECOVERED'
      : 'PAYMENT_VERIFIED_BOOKING_CONFIRMED',
    entityType: 'booking',
    entityId: booking._id,
    summary: `Verified Razorpay payment ${gatewayPaymentId} (${sourceLabel}) and confirmed booking ${booking.bookingCode}.`,
    metadata: {
      bookingCode: booking.bookingCode,
      gatewayOrderId: updatedPayment.gatewayOrderId,
      gatewayPaymentId,
      amountPaise: updatedPayment.amountPaise,
      paymentStatus: booking.paymentStatus,
      recoveredAfterHoldExpiry: Boolean(wasHoldExpired),
    },
  });

  const serializedBooking = serializeBookingWithIst(booking, {
    isOnlinePaymentEnabled: Boolean(getPublicRazorpayKeyId()),
  });
  const serializedPayment = serializePaymentWithIst(updatedPayment);

  await scheduleNotificationTask(() =>
    sendBookingConfirmedNotifications(serializedBooking, serializedPayment)
  );

  return {
    booking: serializedBooking,
    payment: serializedPayment,
    alreadyVerified: false,
    conflictAfterExpiry: false,
  };
}

export async function createRazorpayOrderForBooking({
  bookingId,
  bookingCode,
  req,
}) {
  await expireStaleBookingHolds();

  const razorpay = getRazorpayClient();
  const publicKeyId = getPublicRazorpayKeyId();

  const normalizedCode = String(bookingCode || '')
    .trim()
    .toUpperCase();
  const booking = await Booking.findOne({
    _id: bookingId,
    bookingCode: normalizedCode,
  });

  if (!booking) {
    throw new AppError(
      'Booking reservation not found.',
      404,
      'BOOKING_NOT_FOUND'
    );
  }

  // Duplicate payment protection
  const existingCaptured = await Payment.findOne({
    bookingId: booking._id,
    status: 'captured',
  }).lean();

  if (booking.status === 'confirmed' || existingCaptured) {
    throw new AppError(
      'Advance payment for this booking has already been completed.',
      409,
      'PAYMENT_ALREADY_COMPLETED'
    );
  }

  const now = new Date();
  if (
    !['pending_hold', 'payment_failed'].includes(booking.status) ||
    !booking.holdExpiresAt ||
    new Date(booking.holdExpiresAt) <= now
  ) {
    if (
      ['pending_hold', 'payment_failed'].includes(booking.status) &&
      booking.holdExpiresAt &&
      new Date(booking.holdExpiresAt) <= now
    ) {
      booking.status = 'expired';
      await booking.save();
      await Availability.deleteMany({
        bookingId: booking._id,
        status: 'temporary_hold',
      });
      await Payment.updateMany(
        { bookingId: booking._id, status: 'created' },
        { $set: { status: 'expired', failureReason: 'Booking hold expired' } }
      );
    }

    throw new AppError(
      'This temporary booking hold is no longer active or has expired. Please start a new reservation.',
      409,
      'BOOKING_HOLD_EXPIRED'
    );
  }

  // Backend-authoritative advance amount calculation — never accepts client amounts
  const settings = await Setting.findOne({ key: 'main' }).lean();
  const isAdvanceConfigured = Boolean(
    settings?.bookingConfig?.isAdvanceConfigured
  );
  const configuredAdvancePaise = booking.pricing?.advanceAmountPaise ?? 0;

  if (!isAdvanceConfigured || configuredAdvancePaise <= 0) {
    throw new AppError(
      'Online advance deposit amount is to be configured by the venue owner. Please contact Virat Palace directly to confirm your held dates.',
      422,
      'ADVANCE_PAYMENT_NOT_CONFIGURED'
    );
  }

  const payablePaise = Math.min(
    configuredAdvancePaise,
    booking.pricing.remainingBalancePaise
  );

  if (!Number.isInteger(payablePaise) || payablePaise < 100) {
    throw new AppError(
      'Advance payment amount must be at least ₹1.00 (100 paise) for Razorpay orders.',
      422,
      'INVALID_ADVANCE_AMOUNT'
    );
  }

  // Idempotent reuse of an existing open `created` order for the exact authoritative amount
  let paymentDoc = await Payment.findOne({
    bookingId: booking._id,
    paymentMode: 'razorpay',
    paymentType: 'advance',
    status: 'created',
    amountPaise: payablePaise,
  }).sort({ createdAt: -1 });

  if (!paymentDoc) {
    let gatewayOrder;
    try {
      gatewayOrder = await razorpay.orders.create({
        amount: payablePaise,
        currency: 'INR',
        receipt: booking.bookingCode,
        notes: {
          bookingId: String(booking._id),
          bookingCode: booking.bookingCode,
          paymentType: 'advance',
        },
      });
    } catch (err) {
      throw new AppError(
        'Unable to initialize payment order with Razorpay Test Mode gateway. Please retry shortly.',
        502,
        'PAYMENT_GATEWAY_ORDER_FAILED'
      );
    }

    if (
      !gatewayOrder?.id ||
      Number(gatewayOrder.amount) !== payablePaise ||
      String(gatewayOrder.currency || 'INR').toUpperCase() !== 'INR'
    ) {
      throw new AppError(
        'Gateway order validation failed due to unexpected amount or currency.',
        502,
        'GATEWAY_ORDER_INTEGRITY_ERROR'
      );
    }

    paymentDoc = await Payment.create({
      bookingId: booking._id,
      bookingCode: booking.bookingCode,
      paymentMode: 'razorpay',
      paymentType: 'advance',
      amountPaise: payablePaise,
      currency: 'INR',
      gatewayOrderId: gatewayOrder.id,
      status: 'created',
    });

    await recordAudit({
      req,
      actorType: 'public_request',
      action: 'PAYMENT_ORDER_CREATED',
      entityType: 'payment',
      entityId: paymentDoc._id,
      summary: `Created Razorpay Test Mode advance order ${gatewayOrder.id} for booking ${booking.bookingCode}.`,
      metadata: {
        bookingCode: booking.bookingCode,
        gatewayOrderId: gatewayOrder.id,
        amountPaise: payablePaise,
      },
    });
  }

  if (booking.paymentStatus === 'unpaid' || booking.paymentStatus === 'failed') {
    booking.paymentStatus = 'pending';
    await booking.save();
  }

  // Public-safe Checkout payload ONLY (RAZORPAY_KEY_SECRET is never returned)
  return {
    razorpayKeyId: publicKeyId,
    isTestMode: true,
    orderId: paymentDoc.gatewayOrderId,
    amountPaise: paymentDoc.amountPaise,
    currency: 'INR',
    bookingId: booking._id,
    bookingCode: booking.bookingCode,
    venueName: settings?.venueName || 'Virat Palace',
    description: `Advance Booking Deposit — ${booking.eventNameSnapshot} (${booking.bookingCode})`,
    prefill: {
      name: booking.customer.fullName,
      email: booking.customer.email,
      contact: booking.customer.mobile,
    },
    holdExpiresAt: booking.holdExpiresAt,
  };
}

export async function verifyRazorpayPayment({
  bookingId,
  bookingCode,
  razorpay_order_id,
  razorpay_payment_id,
  razorpay_signature,
  req,
}) {
  await expireStaleBookingHolds();

  const razorpay = getRazorpayClient();
  const keySecret = getEffectiveKeySecret(razorpay);

  const normalizedCode = String(bookingCode || '')
    .trim()
    .toUpperCase();
  const booking = await Booking.findOne({
    _id: bookingId,
    bookingCode: normalizedCode,
  });

  if (!booking) {
    throw new AppError(
      'Booking reservation not found.',
      404,
      'BOOKING_NOT_FOUND'
    );
  }

  // Verify the submitted order_id actually belongs to THIS booking (blocks cross-booking order substitution)
  const payment = await Payment.findOne({
    bookingId: booking._id,
    gatewayOrderId: razorpay_order_id,
  });

  if (!payment) {
    await recordAudit({
      req,
      actorType: 'public_request',
      action: 'PAYMENT_ORDER_MISMATCH',
      entityType: 'booking',
      entityId: booking._id,
      summary: `Rejected mismatched Razorpay order ${razorpay_order_id} submitted for booking ${booking.bookingCode}.`,
      metadata: {
        bookingCode: booking.bookingCode,
        submittedOrderId: razorpay_order_id,
      },
    });
    throw new AppError(
      'Payment order does not match this booking reservation.',
      400,
      'PAYMENT_ORDER_MISMATCH'
    );
  }

  // Idempotent return if this exact payment was already verified
  if (
    payment.status === 'captured' &&
    payment.gatewayPaymentId === razorpay_payment_id
  ) {
    return {
      booking: serializeBookingWithIst(booking, {
        isOnlinePaymentEnabled: Boolean(getPublicRazorpayKeyId()),
      }),
      payment: serializePaymentWithIst(payment),
      alreadyVerified: true,
    };
  }

  // Block duplicate second payment on an already-paid booking
  const otherCaptured = await Payment.findOne({
    bookingId: booking._id,
    status: 'captured',
    gatewayPaymentId: { $ne: razorpay_payment_id },
  }).lean();

  if (otherCaptured) {
    throw new AppError(
      'A verified advance payment has already been recorded for this booking.',
      409,
      'PAYMENT_ALREADY_COMPLETED'
    );
  }

  // Constant-time HMAC-SHA256 verification BEFORE hold-expiry checks so invalid signatures never trigger refund tracking
  const isSignatureValid = verifyRazorpayPaymentSignature({
    orderId: razorpay_order_id,
    paymentId: razorpay_payment_id,
    signature: razorpay_signature,
    keySecret,
  });

  if (!isSignatureValid) {
    await recordAudit({
      req,
      actorType: 'public_request',
      action: 'PAYMENT_SIGNATURE_INVALID',
      entityType: 'payment',
      entityId: payment._id,
      summary: `Invalid Razorpay payment signature rejected for booking ${booking.bookingCode}.`,
      metadata: {
        bookingCode: booking.bookingCode,
        gatewayOrderId: razorpay_order_id,
        gatewayPaymentId: razorpay_payment_id,
      },
    });
    throw new AppError(
      'Payment signature verification failed. Booking could not be confirmed.',
      400,
      'INVALID_PAYMENT_SIGNATURE'
    );
  }

  // Idempotent conflict return if this expired late payment was already flagged for refund
  if (
    payment.status === 'refund_required' &&
    payment.gatewayPaymentId === razorpay_payment_id
  ) {
    throw new AppError(
      'Your temporary booking hold expired before payment completed, so the dates could not be confirmed. Your captured payment has already been flagged for an owner refund.',
      409,
      'HOLD_EXPIRED_REFUND_REQUIRED'
    );
  }

  // Cross-verify gateway payment amount, order binding & authoritative capture status
  let gatewayMethod = null;
  let remoteStatus = 'captured';
  if (typeof razorpay.payments?.fetch === 'function') {
    let remotePayment;
    try {
      remotePayment = await razorpay.payments.fetch(razorpay_payment_id);
    } catch {
      throw new AppError(
        'Unable to confirm payment status with Razorpay gateway. Please retry verification.',
        502,
        'GATEWAY_PAYMENT_FETCH_FAILED'
      );
    }

    if (
      remotePayment.order_id !== razorpay_order_id ||
      Number(remotePayment.amount) !== payment.amountPaise ||
      String(remotePayment.currency || 'INR').toUpperCase() !== 'INR'
    ) {
      await recordAudit({
        req,
        actorType: 'public_request',
        action: 'PAYMENT_AMOUNT_TAMPER_DETECTED',
        entityType: 'payment',
        entityId: payment._id,
        summary: `Payment amount or order mismatch detected from gateway for booking ${booking.bookingCode}.`,
        metadata: {
          bookingCode: booking.bookingCode,
          expectedAmountPaise: payment.amountPaise,
          actualAmountPaise: remotePayment?.amount,
          expectedOrderId: razorpay_order_id,
          actualOrderId: remotePayment?.order_id,
        },
      });
      throw new AppError(
        'Verified payment amount does not match the authoritative booking advance.',
        400,
        'PAYMENT_AMOUNT_MISMATCH'
      );
    }

    remoteStatus = String(remotePayment.status || '').toLowerCase();
    gatewayMethod = remotePayment.method || null;
  }

  // Prevent confirming an expired hold; flag late gateway captures safely for owner refund
  const holdCheckNow = new Date();
  const isHoldExpired =
    booking.status === 'expired' ||
    booking.status === 'expired_conflict' ||
    (['pending_hold', 'payment_failed'].includes(booking.status) &&
      booking.holdExpiresAt &&
      new Date(booking.holdExpiresAt) <= holdCheckNow);

  if (isHoldExpired) {
    await Availability.deleteMany({
      bookingId: booking._id,
      status: 'temporary_hold',
    });

    if (remoteStatus === 'captured') {
      const flaggedPayment = await Payment.findOneAndUpdate(
        {
          _id: payment._id,
          status: { $nin: ['captured', 'refund_required', 'refunded'] },
        },
        {
          $set: {
            gatewayPaymentId: razorpay_payment_id,
            gatewaySignature: razorpay_signature,
            ...(gatewayMethod ? { gatewayMethod } : {}),
            paidAt: holdCheckNow,
            status: 'refund_required',
            notes:
              'Payment captured at Razorpay after temporary hold expired. Refund required by owner.',
          },
        },
        { new: true }
      );

      await Booking.updateOne(
        {
          _id: booking._id,
          status: { $ne: 'confirmed' },
        },
        {
          $set: {
            status: 'expired_conflict',
            paymentStatus: 'refund_pending',
            holdExpiresAt: null,
          },
        }
      );

      if (flaggedPayment) {
        await recordAudit({
          req,
          actorType: 'public_request',
          action: 'PAYMENT_CAPTURED_AFTER_HOLD_EXPIRY',
          entityType: 'booking',
          entityId: booking._id,
          summary: `Captured Razorpay payment ${razorpay_payment_id} verified after hold expiry on ${booking.bookingCode}; flagged for owner refund without confirming booking.`,
          metadata: {
            bookingCode: booking.bookingCode,
            gatewayOrderId: razorpay_order_id,
            gatewayPaymentId: razorpay_payment_id,
            amountPaise: payment.amountPaise,
            source: 'client_verify',
          },
        });
      }

      throw new AppError(
        'Your temporary booking hold expired before payment completed, so the dates could not be confirmed. Your captured payment has been flagged for an owner refund.',
        409,
        'HOLD_EXPIRED_REFUND_REQUIRED'
      );
    }

    if (booking.status !== 'expired' && booking.status !== 'expired_conflict') {
      await Booking.updateOne(
        {
          _id: booking._id,
          status: { $in: ['pending_hold', 'payment_failed'] },
        },
        { $set: { status: 'expired' } }
      );
    }

    await Payment.updateOne(
      {
        _id: payment._id,
        status: { $nin: ['captured', 'refund_required', 'refunded'] },
      },
      {
        $set: {
          status: remoteStatus === 'failed' ? 'failed' : 'expired',
          failureReason: `Booking hold expired (gateway status: ${remoteStatus || 'unknown'})`,
        },
      }
    );

    throw new AppError(
      'This temporary booking hold has expired and cannot be confirmed online. Please start a new reservation.',
      409,
      'BOOKING_HOLD_EXPIRED'
    );
  }

  if (['failed', 'refunded', 'created'].includes(remoteStatus)) {
    throw new AppError(
      `Gateway reports payment status "${remoteStatus}" and cannot confirm booking.`,
      400,
      'PAYMENT_NOT_CAPTURED'
    );
  }

  const outcome = await finalizeCapturedPaymentOnBooking({
    booking,
    payment,
    gatewayPaymentId: razorpay_payment_id,
    gatewaySignature: razorpay_signature,
    gatewayMethod,
    sourceLabel: 'client_verify',
    req,
  });

  if (outcome.conflictAfterExpiry) {
    throw new AppError(
      'Your payment arrived after the temporary hold expired and the dates were reserved by another guest. Your payment has been flagged for an owner refund.',
      409,
      'HOLD_EXPIRED_DATE_CONFLICT'
    );
  }

  return outcome;
}

export async function recordRazorpayPaymentFailure({
  bookingId,
  bookingCode,
  razorpay_order_id,
  razorpay_payment_id = null,
  action = 'failed',
  reason = '',
  req,
}) {
  await expireStaleBookingHolds();

  const normalizedCode = String(bookingCode || '')
    .trim()
    .toUpperCase();
  const booking = await Booking.findOne({
    _id: bookingId,
    bookingCode: normalizedCode,
  });

  if (!booking) {
    throw new AppError(
      'Booking reservation not found.',
      404,
      'BOOKING_NOT_FOUND'
    );
  }

  const payment = await Payment.findOne({
    bookingId: booking._id,
    gatewayOrderId: razorpay_order_id,
  });

  if (!payment) {
    throw new AppError(
      'Payment order does not match this booking reservation.',
      400,
      'PAYMENT_ORDER_MISMATCH'
    );
  }

  // Never downgrade an already-captured payment or confirmed booking
  if (payment.status === 'captured' || booking.status === 'confirmed') {
    return {
      booking: serializeBookingWithIst(booking, {
        isOnlinePaymentEnabled: Boolean(getPublicRazorpayKeyId()),
      }),
      payment: serializePaymentWithIst(payment),
    };
  }

  const now = new Date();
  const holdStillActive =
    booking.holdExpiresAt && new Date(booking.holdExpiresAt) > now;

  const cleanReason =
    reason.trim() ||
    (action === 'cancelled'
      ? 'Payment checkout cancelled by customer.'
      : 'Payment attempt failed at gateway.');

  payment.status = action === 'cancelled' ? 'cancelled' : 'failed';
  payment.failureReason = cleanReason;
  if (razorpay_payment_id) {
    payment.gatewayPaymentId = razorpay_payment_id;
  }
  await payment.save();

  if (!holdStillActive) {
    booking.status = 'expired';
    booking.paymentStatus = action === 'cancelled' ? 'unpaid' : 'failed';
    await Availability.deleteMany({
      bookingId: booking._id,
      status: 'temporary_hold',
    });
  } else if (action === 'cancelled') {
    // Keep temporary hold active so customer can retry Checkout immediately
    if (booking.status === 'payment_failed') {
      booking.status = 'pending_hold';
    }
    booking.paymentStatus = 'unpaid';
  } else {
    booking.status = 'payment_failed';
    booking.paymentStatus = 'failed';
  }
  await booking.save();

  await recordAudit({
    req,
    actorType: 'public_request',
    action:
      action === 'cancelled'
        ? 'PAYMENT_CHECKOUT_CANCELLED'
        : 'PAYMENT_ATTEMPT_FAILED',
    entityType: 'payment',
    entityId: payment._id,
    summary: `Customer payment ${action} for booking ${booking.bookingCode}: ${cleanReason}`,
    metadata: {
      bookingCode: booking.bookingCode,
      gatewayOrderId: razorpay_order_id,
      gatewayPaymentId: razorpay_payment_id,
      holdStillActive: Boolean(holdStillActive),
    },
  });

  const serializedBooking = serializeBookingWithIst(booking, {
    isOnlinePaymentEnabled: Boolean(getPublicRazorpayKeyId()),
  });
  const serializedPayment = serializePaymentWithIst(payment);

  if (action === 'failed') {
    await scheduleNotificationTask(() =>
      sendPaymentFailedNotifications(serializedBooking, serializedPayment)
    );
  }

  return {
    booking: serializedBooking,
    payment: serializedPayment,
  };
}

export async function handleRazorpayWebhook({
  rawBodyBuffer,
  signatureHeader,
  eventIdHeader = '',
  webhookSecretOverride = null,
  req,
}) {
  const webhookSecret = webhookSecretOverride ?? env.RAZORPAY_WEBHOOK_SECRET;

  if (!webhookSecret) {
    throw new AppError(
      'Razorpay webhook secret is not configured on the server.',
      503,
      'WEBHOOK_SECRET_NOT_CONFIGURED'
    );
  }

  if (!Buffer.isBuffer(rawBodyBuffer) || rawBodyBuffer.length === 0) {
    throw new AppError(
      'Raw webhook payload buffer is required for HMAC verification.',
      400,
      'INVALID_WEBHOOK_PAYLOAD'
    );
  }

  const isSignatureValid = verifyRazorpayWebhookSignature({
    rawBodyBuffer,
    signatureHeader,
    webhookSecret,
  });

  if (!isSignatureValid) {
    await recordAudit({
      req,
      actorType: 'system',
      action: 'WEBHOOK_SIGNATURE_INVALID',
      entityType: 'webhook',
      summary: 'Rejected Razorpay webhook request with invalid HMAC signature.',
      metadata: {
        hasSignatureHeader: Boolean(signatureHeader),
        eventIdHeader: eventIdHeader || null,
      },
    });
    throw new AppError(
      'Invalid Razorpay webhook signature.',
      400,
      'INVALID_WEBHOOK_SIGNATURE'
    );
  }

  let parsedPayload;
  try {
    parsedPayload = JSON.parse(rawBodyBuffer.toString('utf8'));
  } catch {
    throw new AppError(
      'Malformed JSON in verified webhook body.',
      400,
      'MALFORMED_WEBHOOK_JSON'
    );
  }

  const eventType = String(parsedPayload?.event || '');
  const paymentEntity = parsedPayload?.payload?.payment?.entity || null;
  const refundEntity = parsedPayload?.payload?.refund?.entity || null;

  const gatewayOrderId = paymentEntity?.order_id || null;
  const gatewayPaymentId =
    paymentEntity?.id || refundEntity?.payment_id || null;

  const dedupKey =
    (eventIdHeader && String(eventIdHeader).trim()) ||
    `${eventType}:${refundEntity?.id || gatewayPaymentId || gatewayOrderId || 'unknown'}:${paymentEntity?.status || refundEntity?.status || ''}`;

  let payment = null;
  if (gatewayOrderId) {
    payment = await Payment.findOne({ gatewayOrderId });
  }
  if (!payment && gatewayPaymentId) {
    payment = await Payment.findOne({ gatewayPaymentId });
  }

  if (!payment) {
    return {
      received: true,
      processed: false,
      reason: 'payment_not_tracked',
      event: eventType,
    };
  }

  // Idempotent duplicate webhook guard
  if (
    Array.isArray(payment.webhookEventsProcessed) &&
    payment.webhookEventsProcessed.includes(dedupKey)
  ) {
    return {
      received: true,
      processed: false,
      duplicate: true,
      event: eventType,
    };
  }

  const booking = await Booking.findById(payment.bookingId);
  if (!booking) {
    await Payment.updateOne(
      { _id: payment._id },
      { $addToSet: { webhookEventsProcessed: dedupKey } }
    );
    return {
      received: true,
      processed: false,
      reason: 'booking_not_found',
      event: eventType,
    };
  }

  if (eventType === 'payment.captured') {
    if (
      Number(paymentEntity?.amount) !== payment.amountPaise ||
      String(paymentEntity?.currency || 'INR').toUpperCase() !== 'INR'
    ) {
      await recordAudit({
        req,
        actorType: 'system',
        action: 'WEBHOOK_AMOUNT_MISMATCH',
        entityType: 'payment',
        entityId: payment._id,
        summary: `Webhook payment.captured amount mismatch on booking ${booking.bookingCode}.`,
        metadata: {
          bookingCode: booking.bookingCode,
          expectedAmountPaise: payment.amountPaise,
          webhookAmountPaise: paymentEntity?.amount,
        },
      });
      throw new AppError(
        'Webhook payment amount does not match tracked order amount.',
        400,
        'PAYMENT_AMOUNT_MISMATCH'
      );
    }

    const result = await finalizeCapturedPaymentOnBooking({
      booking,
      payment,
      gatewayPaymentId: paymentEntity.id,
      gatewayMethod: paymentEntity.method || null,
      dedupEventKey: dedupKey,
      sourceLabel: 'webhook',
      req,
    });

    return {
      received: true,
      processed: !result.alreadyVerified,
      duplicate: Boolean(result.alreadyVerified),
      conflictAfterExpiry: Boolean(result.conflictAfterExpiry),
      event: eventType,
    };
  }

  if (eventType === 'payment.failed') {
    if (payment.status !== 'captured' && booking.status !== 'confirmed') {
      const failDesc =
        paymentEntity?.error_description ||
        paymentEntity?.error_reason ||
        'Gateway reported payment.failed webhook';

      payment.status = 'failed';
      payment.failureReason = String(failDesc).slice(0, 500);
      if (gatewayPaymentId) {
        payment.gatewayPaymentId = gatewayPaymentId;
      }
      if (!payment.webhookEventsProcessed.includes(dedupKey)) {
        payment.webhookEventsProcessed.push(dedupKey);
      }
      await payment.save();

      const now = new Date();
      const holdStillActive =
        booking.holdExpiresAt && new Date(booking.holdExpiresAt) > now;
      booking.status = holdStillActive ? 'payment_failed' : 'expired';
      booking.paymentStatus = 'failed';
      if (!holdStillActive) {
        await Availability.deleteMany({
          bookingId: booking._id,
          status: 'temporary_hold',
        });
      }
      await booking.save();

      await recordAudit({
        req,
        actorType: 'system',
        action: 'WEBHOOK_PAYMENT_FAILED',
        entityType: 'payment',
        entityId: payment._id,
        summary: `Processed payment.failed webhook for booking ${booking.bookingCode}.`,
        metadata: {
          bookingCode: booking.bookingCode,
          gatewayOrderId,
          gatewayPaymentId,
        },
      });

      await scheduleNotificationTask(() =>
        sendPaymentFailedNotifications(
          serializeBookingWithIst(booking),
          serializePaymentWithIst(payment)
        )
      );
    } else {
      await Payment.updateOne(
        { _id: payment._id },
        { $addToSet: { webhookEventsProcessed: dedupKey } }
      );
    }

    return {
      received: true,
      processed: true,
      event: eventType,
    };
  }

  if (eventType === 'refund.processed' || eventType === 'refund.created') {
    payment.status = 'refunded';
    if (!payment.webhookEventsProcessed.includes(dedupKey)) {
      payment.webhookEventsProcessed.push(dedupKey);
    }
    await payment.save();

    booking.paymentStatus = 'refunded';
    await booking.save();

    await recordAudit({
      req,
      actorType: 'system',
      action: 'WEBHOOK_REFUND_PROCESSED',
      entityType: 'payment',
      entityId: payment._id,
      summary: `Processed ${eventType} webhook for booking ${booking.bookingCode}.`,
      metadata: {
        bookingCode: booking.bookingCode,
        refundId: refundEntity?.id || null,
        gatewayPaymentId,
      },
    });

    return {
      received: true,
      processed: true,
      event: eventType,
    };
  }

  await Payment.updateOne(
    { _id: payment._id },
    { $addToSet: { webhookEventsProcessed: dedupKey } }
  );

  return {
    received: true,
    processed: false,
    reason: 'unhandled_event_type',
    event: eventType,
  };
}

export async function listAdminPayments({ bookingId, status, page, limit }) {
  await expireStaleBookingHolds();
  const filter = {};
  if (bookingId) filter.bookingId = bookingId;
  if (status) filter.status = status;

  const skip = (page - 1) * limit;
  const [payments, total] = await Promise.all([
    Payment.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    Payment.countDocuments(filter),
  ]);

  return {
    payments: payments.map(serializePaymentWithIst),
    meta: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
}
