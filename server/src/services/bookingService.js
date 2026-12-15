import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { Booking } from '../models/Booking.js';
import { Availability } from '../models/Availability.js';
import { Event } from '../models/Event.js';
import { Setting } from '../models/Setting.js';
import { Payment } from '../models/Payment.js';
import { getPublicRazorpayKeyId } from '../config/razorpay.js';
import { AppError } from '../middleware/errorMiddleware.js';
import { calculateEventPricing } from './pricingService.js';
import { recordAudit } from './auditService.js';
import {
  scheduleNotificationTask,
  sendBookingCancelledNotification,
  sendBookingConfirmedNotifications,
  sendBookingHoldNotifications,
} from './emailService.js';
import {
  enumerateIsoDateRange,
  formatIstDateTime,
  getMaxAdvanceIstDate,
  getMinBookingIstDate,
  getTodayIstDate,
  normalizeIndianMobile,
} from '../utils/dateAndMoneyUtils.js';

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function createRandomCodeSuffix(length = 6) {
  const bytes = crypto.randomBytes(length);
  let out = '';
  for (let i = 0; i < length; i += 1) {
    out += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  }
  return out;
}

async function generateUniqueBookingCode() {
  const year = getTodayIstDate().slice(0, 4);
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const candidate = `VP-${year}-${createRandomCodeSuffix(6)}`;
    const exists = await Booking.exists({ bookingCode: candidate });
    if (!exists) return candidate;
  }
  return `VP-${year}-${Date.now().toString(36).toUpperCase()}`;
}

function isDuplicateKeyOrWriteConflict(err) {
  if (!err) return false;
  if (err.code === 11000) return true;
  if (Array.isArray(err.writeErrors) && err.writeErrors.some((e) => e.code === 11000)) {
    return true;
  }
  if (
    typeof err.hasErrorLabel === 'function' &&
    (err.hasErrorLabel('TransientTransactionError') ||
      err.codeName === 'WriteConflict')
  ) {
    return true;
  }
  return false;
}

function supportsReplicaSetTransactions() {
  try {
    const client = mongoose.connection?.getClient?.();
    const topologyType = client?.topology?.description?.type || '';
    return (
      topologyType.includes('ReplicaSet') || topologyType === 'Sharded'
    );
  } catch {
    return false;
  }
}

export function serializeBookingWithIst(bookingDoc, extra = {}) {
  const raw =
    typeof bookingDoc.toJSON === 'function' ? bookingDoc.toJSON() : bookingDoc;
  return {
    ...raw,
    createdAtIst: raw.createdAt ? formatIstDateTime(raw.createdAt) : null,
    updatedAtIst: raw.updatedAt ? formatIstDateTime(raw.updatedAt) : null,
    holdExpiresAtIst: raw.holdExpiresAt
      ? formatIstDateTime(raw.holdExpiresAt)
      : null,
    confirmedAtIst: raw.confirmedAt ? formatIstDateTime(raw.confirmedAt) : null,
    cancelledAtIst: raw.cancelledAt ? formatIstDateTime(raw.cancelledAt) : null,
    ...extra,
  };
}

/**
 * Transitions expired `pending_hold` bookings to `expired` and releases
 * expired `temporary_hold` calendar locks atomically.
 */
export async function expireStaleBookingHolds(referenceDate = new Date()) {
  const expiredFilter = {
    status: { $in: ['pending_hold', 'payment_failed'] },
    holdExpiresAt: { $ne: null, $lte: referenceDate },
  };

  const staleBookings = await Booking.find(expiredFilter)
    .select('_id bookingCode')
    .lean();

  let expiredBookingsCount = 0;
  if (staleBookings.length > 0) {
    const staleIds = staleBookings.map((b) => b._id);
    const updateRes = await Booking.updateMany(
      { _id: { $in: staleIds }, status: { $in: ['pending_hold', 'payment_failed'] } },
      { $set: { status: 'expired' } }
    );
    expiredBookingsCount = updateRes.modifiedCount || 0;

    await Availability.deleteMany({
      bookingId: { $in: staleIds },
      status: 'temporary_hold',
    });

    await Payment.updateMany(
      { bookingId: { $in: staleIds }, status: 'created' },
      { $set: { status: 'expired', failureReason: 'Temporary booking hold expired.' } }
    );
  }

  const releasedRes = await Availability.deleteMany({
    status: 'temporary_hold',
    holdExpiresAt: { $ne: null, $lte: referenceDate },
  });

  return {
    expiredBookingsCount,
    releasedDatesCount: releasedRes.deletedCount || 0,
  };
}

async function buildDateConflictError(dates) {
  const conflicts = await Availability.find({
    date: { $in: dates },
  })
    .select('date status -_id')
    .sort({ date: 1 })
    .lean();

  const details =
    conflicts.length > 0
      ? conflicts.map((c) => ({
          field: c.date,
          message: `Date ${c.date} is currently ${c.status.replace('_', ' ')}.`,
        }))
      : dates.map((d) => ({
          field: d,
          message: `Date ${d} was just reserved by another request.`,
        }));

  return new AppError(
    'One or more selected celebration dates are unavailable. Please choose available dates.',
    409,
    'DATE_CONFLICT',
    details
  );
}

/**
 * Acquires unique per-date locks in `availability` and inserts `Booking`.
 * Uses MongoDB ACID transactions on Replica Sets (MongoDB Atlas) and
 * WiredTiger unique-index `{ date: 1 }` mutual exclusion + compensating
 * `{ bookingId }` rollback on standalone test instances.
 */
async function lockDatesAndInsertBooking({
  dates,
  availabilityStatus,
  holdExpiresAt,
  updatedBy = null,
  bookingPayload,
}) {
  await Availability.createIndexes();

  const preExisting = await Availability.find({
    date: { $in: dates },
  })
    .select('date status -_id')
    .lean();

  if (preExisting.length > 0) {
    throw await buildDateConflictError(dates);
  }

  const bookingId = new mongoose.Types.ObjectId();
  const lockDocs = dates.map((isoDate) => ({
    date: isoDate,
    status: availabilityStatus,
    bookingId,
    holdExpiresAt: availabilityStatus === 'temporary_hold' ? holdExpiresAt : null,
    blockReason: null,
    updatedBy,
  }));

  const fullBookingDoc = {
    ...bookingPayload,
    _id: bookingId,
  };

  if (supportsReplicaSetTransactions()) {
    const session = await mongoose.startSession();
    try {
      let createdBooking = null;
      await session.withTransaction(async () => {
        const insideCheck = await Availability.find({
          date: { $in: dates },
        })
          .session(session)
          .select('date status')
          .lean();

        if (insideCheck.length > 0) {
          throw new AppError(
            'One or more selected celebration dates are unavailable.',
            409,
            'DATE_CONFLICT'
          );
        }

        await Availability.insertMany(lockDocs, { session, ordered: true });
        const inserted = await Booking.create([fullBookingDoc], { session });
        createdBooking = inserted[0];
      });
      return createdBooking;
    } catch (err) {
      if (err instanceof AppError && err.code === 'DATE_CONFLICT') {
        throw await buildDateConflictError(dates);
      }
      if (isDuplicateKeyOrWriteConflict(err)) {
        throw await buildDateConflictError(dates);
      }
      throw err;
    } finally {
      await session.endSession();
    }
  }

  // Standalone MongoDB fallback (e.g. MongoMemoryServer): unique `{ date: 1 }` index guarantees mutual exclusion
  try {
    await Availability.insertMany(lockDocs, { ordered: true });
  } catch (err) {
    await Availability.deleteMany({ bookingId });
    if (isDuplicateKeyOrWriteConflict(err)) {
      throw await buildDateConflictError(dates);
    }
    throw err;
  }

  try {
    const createdBooking = await Booking.create(fullBookingDoc);
    return createdBooking;
  } catch (err) {
    await Availability.deleteMany({ bookingId });
    throw err;
  }
}

export async function createCustomerBookingHold({ payload, req }) {
  await expireStaleBookingHolds();

  const todayIst = getTodayIstDate();
  if (payload.startDate < todayIst) {
    throw new AppError(
      'Celebration start date cannot be in the past.',
      400,
      'PAST_DATE_NOT_ALLOWED'
    );
  }
  if (payload.endDate < payload.startDate) {
    throw new AppError(
      'Celebration end date must be on or after the start date.',
      400,
      'INVALID_DATE_RANGE'
    );
  }

  const settings = await Setting.findOne({ key: 'main' }).lean();
  const minBookingNoticeDays = settings?.bookingConfig?.minBookingNoticeDays ?? 10;
  const minOnlineBookingDate = getMinBookingIstDate(minBookingNoticeDays);
  const maxAdvanceMonths =
    settings?.bookingConfig?.maxBookingAdvanceMonths ?? 18;
  const maxAdvanceDate = getMaxAdvanceIstDate(maxAdvanceMonths);
  const maxDaysPerBooking = settings?.bookingConfig?.maxDaysPerBooking ?? 10;

  if (payload.startDate < minOnlineBookingDate || payload.endDate < minOnlineBookingDate) {
    throw new AppError(
      `Online bookings require at least ${minBookingNoticeDays} days advance notice. Earliest bookable online date is ${minOnlineBookingDate}.`,
      400,
      'MIN_BOOKING_NOTICE_NOT_MET'
    );
  }

  if (payload.startDate > maxAdvanceDate || payload.endDate > maxAdvanceDate) {
    throw new AppError(
      `Online bookings are currently open up to ${maxAdvanceMonths} months in advance (until ${maxAdvanceDate}).`,
      400,
      'ADVANCE_WINDOW_EXCEEDED'
    );
  }

  const requestedDates = enumerateIsoDateRange(payload.startDate, payload.endDate);
  if (requestedDates.length === 0) {
    throw new AppError(
      'Selected celebration date range is invalid.',
      400,
      'INVALID_DATE_RANGE'
    );
  }
  if (requestedDates.length > maxDaysPerBooking) {
    throw new AppError(
      `Online bookings support up to ${maxDaysPerBooking} consecutive days per request.`,
      400,
      'MAX_DAYS_EXCEEDED'
    );
  }

  // Server-authoritative pricing calculation (throws 422 PRICING_NOT_CONFIGURED if event or facility price is unset)
  const breakdown = await calculateEventPricing({
    eventId: payload.eventId,
    startDate: payload.startDate,
    endDate: payload.endDate,
    selectedAmenities: payload.selectedAmenities || [],
  });

  const dates = enumerateIsoDateRange(payload.startDate, payload.endDate);
  const holdMinutes = settings?.bookingConfig?.bookingHoldMinutes ?? 15;
  const holdExpiresAt = new Date(Date.now() + holdMinutes * 60 * 1000);
  const bookingCode = await generateUniqueBookingCode();
  const normalizedMobile = normalizeIndianMobile(payload.customer.mobile);

  const advancePaise = breakdown.isAdvanceConfigured
    ? breakdown.advanceAmountPaise ?? 0
    : 0;
  const remainingPaise = breakdown.totalAmountPaise - 0;

  const bookingPayload = {
    bookingCode,
    source: 'online',
    customer: {
      fullName: payload.customer.fullName.trim(),
      mobile: normalizedMobile,
      email: payload.customer.email.trim().toLowerCase(),
    },
    eventId: breakdown.event.id,
    eventNameSnapshot: breakdown.event.name,
    startDate: payload.startDate,
    endDate: payload.endDate,
    totalDays: dates.length,
    expectedGuests: payload.expectedGuests,
    selectedAmenities: breakdown.selectedAmenities,
    additionalRequirements: (payload.additionalRequirements || '').trim(),
    customerMessage: (payload.customerMessage || '').trim(),
    pricing: {
      dailyBreakdown: breakdown.dailyBreakdown,
      baseSubtotalPaise: breakdown.baseSubtotalPaise,
      amenitiesTotalPaise: breakdown.amenitiesTotalPaise,
      discountAmountPaise: breakdown.discountAmountPaise,
      taxAmountPaise: breakdown.taxAmountPaise,
      isCustomQuotation: false,
      customQuotationNote: null,
      totalAmountPaise: breakdown.totalAmountPaise,
      advanceAmountPaise: advancePaise,
      amountPaidPaise: 0,
      remainingBalancePaise: remainingPaise,
    },
    status: 'pending_hold',
    paymentStatus: 'unpaid',
    holdExpiresAt,
  };

  const created = await lockDatesAndInsertBooking({
    dates,
    availabilityStatus: 'temporary_hold',
    holdExpiresAt,
    bookingPayload,
  });

  await recordAudit({
    req,
    actorType: 'public_request',
    action: 'BOOKING_HOLD_CREATED',
    entityType: 'booking',
    entityId: created._id,
    summary: `Customer created temporary booking hold ${created.bookingCode} (${created.startDate} to ${created.endDate}).`,
    metadata: {
      bookingCode: created.bookingCode,
      eventId: String(created.eventId),
      startDate: created.startDate,
      endDate: created.endDate,
      totalDays: created.totalDays,
      totalAmountPaise: created.pricing.totalAmountPaise,
      holdMinutes,
    },
  });

  const serialized = serializeBookingWithIst(created, {
    holdMinutes,
    isAdvanceConfigured: breakdown.isAdvanceConfigured,
    isOnlinePaymentEnabled: Boolean(getPublicRazorpayKeyId()),
  });

  await scheduleNotificationTask(() => sendBookingHoldNotifications(serialized));

  return serialized;
}

export async function getPublicBookingStatusByCode(bookingCode) {
  await expireStaleBookingHolds();

  const normalizedCode = String(bookingCode || '')
    .trim()
    .toUpperCase();

  const booking = await Booking.findOne({ bookingCode: normalizedCode }).lean();
  if (!booking) {
    throw new AppError('Booking reference not found.', 404, 'BOOKING_NOT_FOUND');
  }

  if (
    ['pending_hold', 'payment_failed'].includes(booking.status) &&
    booking.holdExpiresAt &&
    new Date(booking.holdExpiresAt) <= new Date()
  ) {
    await Booking.updateOne(
      { _id: booking._id, status: { $in: ['pending_hold', 'payment_failed'] } },
      { $set: { status: 'expired' } }
    );
    await Availability.deleteMany({
      bookingId: booking._id,
      status: 'temporary_hold',
    });
    await Payment.updateMany(
      { bookingId: booking._id, status: 'created' },
      { $set: { status: 'expired', failureReason: 'Temporary booking hold expired.' } }
    );
    booking.status = 'expired';
  }

  const settings = await Setting.findOne({ key: 'main' }).lean();
  const isAdvanceConfigured = Boolean(
    settings?.bookingConfig?.isAdvanceConfigured
  );

  // Strictly redact all private customer PII (no name, phone, email, requirements, or owner notes)
  return {
    bookingCode: booking.bookingCode,
    eventNameSnapshot: booking.eventNameSnapshot,
    startDate: booking.startDate,
    endDate: booking.endDate,
    totalDays: booking.totalDays,
    status: booking.status,
    paymentStatus: booking.paymentStatus,
    holdExpiresAt: booking.holdExpiresAt,
    holdExpiresAtIst: booking.holdExpiresAt
      ? formatIstDateTime(booking.holdExpiresAt)
      : null,
    confirmedAtIst: booking.confirmedAt ? formatIstDateTime(booking.confirmedAt) : null,
    cancelledAtIst: booking.cancelledAt ? formatIstDateTime(booking.cancelledAt) : null,
    createdAtIst: booking.createdAt ? formatIstDateTime(booking.createdAt) : null,
    isAdvanceConfigured,
    isOnlinePaymentEnabled: Boolean(getPublicRazorpayKeyId()),
    pricing: {
      totalAmountPaise: booking.pricing.totalAmountPaise,
      advanceAmountPaise: isAdvanceConfigured
        ? booking.pricing.advanceAmountPaise
        : null,
      amountPaidPaise: booking.pricing.amountPaidPaise,
      remainingBalancePaise: booking.pricing.remainingBalancePaise,
    },
  };
}

export async function createOwnerManualBooking({ payload, ownerUser, req }) {
  await expireStaleBookingHolds();

  if (payload.endDate < payload.startDate) {
    throw new AppError(
      'Celebration end date must be on or after the start date.',
      400,
      'INVALID_DATE_RANGE'
    );
  }

  const event = await Event.findById(payload.eventId);
  if (!event) {
    throw new AppError('Event category not found.', 404, 'EVENT_NOT_FOUND');
  }

  const dates = enumerateIsoDateRange(payload.startDate, payload.endDate);
  if (dates.length === 0 || dates.length > 30) {
    throw new AppError(
      'Manual booking range must be between 1 and 30 consecutive days.',
      400,
      'INVALID_DATE_RANGE'
    );
  }

  let pricingBlock;
  let selectedAmenities = [];

  if (
    payload.customTotalAmountPaise !== undefined &&
    payload.customTotalAmountPaise !== null
  ) {
    const totalPaise = payload.customTotalAmountPaise;
    const paidPaise = Math.min(totalPaise, payload.amountPaidPaise || 0);
    const advancePaise =
      payload.advanceAmountPaise !== undefined &&
      payload.advanceAmountPaise !== null
        ? Math.min(totalPaise, payload.advanceAmountPaise)
        : paidPaise;

    pricingBlock = {
      dailyBreakdown: [],
      baseSubtotalPaise: totalPaise,
      amenitiesTotalPaise: 0,
      discountAmountPaise: 0,
      taxAmountPaise: 0,
      isCustomQuotation: true,
      customQuotationNote: (payload.customQuotationNote || '').trim() || 'Owner custom quotation',
      totalAmountPaise: totalPaise,
      advanceAmountPaise: advancePaise,
      amountPaidPaise: paidPaise,
      remainingBalancePaise: totalPaise - paidPaise,
    };
  } else {
    const breakdown = await calculateEventPricing({
      eventId: payload.eventId,
      startDate: payload.startDate,
      endDate: payload.endDate,
      selectedAmenities: payload.selectedAmenities || [],
    });
    selectedAmenities = breakdown.selectedAmenities;
    const paidPaise = Math.min(
      breakdown.totalAmountPaise,
      payload.amountPaidPaise || 0
    );
    const advancePaise = breakdown.isAdvanceConfigured
      ? breakdown.advanceAmountPaise ?? paidPaise
      : paidPaise;

    pricingBlock = {
      dailyBreakdown: breakdown.dailyBreakdown,
      baseSubtotalPaise: breakdown.baseSubtotalPaise,
      amenitiesTotalPaise: breakdown.amenitiesTotalPaise,
      discountAmountPaise: breakdown.discountAmountPaise,
      taxAmountPaise: breakdown.taxAmountPaise,
      isCustomQuotation: false,
      customQuotationNote: null,
      totalAmountPaise: breakdown.totalAmountPaise,
      advanceAmountPaise: advancePaise,
      amountPaidPaise: paidPaise,
      remainingBalancePaise: breakdown.totalAmountPaise - paidPaise,
    };
  }

  const targetStatus = payload.status || 'confirmed';
  const settings = await Setting.findOne({ key: 'main' }).lean();
  const holdMinutes = settings?.bookingConfig?.bookingHoldMinutes ?? 15;
  const holdExpiresAt =
    targetStatus === 'pending_hold'
      ? new Date(Date.now() + holdMinutes * 60 * 1000)
      : null;

  const paid = pricingBlock.amountPaidPaise;
  const total = pricingBlock.totalAmountPaise;
  let paymentStatus = 'unpaid';
  if (paid > 0 && paid >= total) {
    paymentStatus = 'fully_paid';
  } else if (paid > 0) {
    paymentStatus = 'advance_paid';
  }

  const bookingCode = await generateUniqueBookingCode();
  const normalizedMobile = normalizeIndianMobile(payload.customer.mobile);

  const bookingPayload = {
    bookingCode,
    source: 'owner_manual',
    customer: {
      fullName: payload.customer.fullName.trim(),
      mobile: normalizedMobile,
      email: payload.customer.email.trim().toLowerCase(),
    },
    eventId: event._id,
    eventNameSnapshot: event.name,
    startDate: payload.startDate,
    endDate: payload.endDate,
    totalDays: dates.length,
    expectedGuests: payload.expectedGuests,
    selectedAmenities,
    additionalRequirements: (payload.additionalRequirements || '').trim(),
    customerMessage: '',
    pricing: pricingBlock,
    status: targetStatus,
    paymentStatus,
    holdExpiresAt,
    confirmedAt: targetStatus === 'confirmed' ? new Date() : null,
    ownerNotes: (payload.ownerNotes || '').trim() || null,
  };

  const created = await lockDatesAndInsertBooking({
    dates,
    availabilityStatus:
      targetStatus === 'confirmed' ? 'booked' : 'temporary_hold',
    holdExpiresAt,
    updatedBy: ownerUser._id,
    bookingPayload,
  });

  await recordAudit({
    req,
    actorId: ownerUser._id,
    actorType: 'owner',
    action: 'BOOKING_MANUAL_CREATED',
    entityType: 'booking',
    entityId: created._id,
    summary: `Owner created manual booking ${created.bookingCode} (${created.status}).`,
    metadata: {
      bookingCode: created.bookingCode,
      status: created.status,
      startDate: created.startDate,
      endDate: created.endDate,
      totalAmountPaise: created.pricing.totalAmountPaise,
      amountPaidPaise: created.pricing.amountPaidPaise,
    },
  });

  return serializeBookingWithIst(created);
}

export async function updateOwnerBookingStatus({
  bookingId,
  payload,
  ownerUser,
  req,
}) {
  await expireStaleBookingHolds();

  const booking = await Booking.findById(bookingId);
  if (!booking) {
    throw new AppError('Booking record not found.', 404, 'BOOKING_NOT_FOUND');
  }

  const nextStatus = payload.status;
  const dates = enumerateIsoDateRange(booking.startDate, booking.endDate);

  if (nextStatus === 'confirmed') {
    if (booking.status === 'cancelled' || booking.status === 'rejected') {
      throw new AppError(
        `Cannot confirm a booking that has already been ${booking.status}.`,
        400,
        'INVALID_STATUS_TRANSITION'
      );
    }

    // Check if any date in [startDate, endDate] is locked by a DIFFERENT booking or manual block
    const foreignLocks = await Availability.find({
      date: { $in: dates },
      $or: [
        { bookingId: null },
        { bookingId: { $ne: booking._id } },
      ],
    })
      .select('date status -_id')
      .lean();

    if (foreignLocks.length > 0) {
      throw new AppError(
        'Cannot confirm booking because one or more dates are now occupied by another booking or block.',
        409,
        'DATE_CONFLICT',
        foreignLocks.map((l) => ({
          field: l.date,
          message: `Date ${l.date} is ${l.status.replace('_', ' ')}.`,
        }))
      );
    }

    const previousStatus = booking.status;

    // Atomically upsert all dates to `booked` for this booking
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
            updatedBy: ownerUser._id,
          },
        },
        upsert: true,
      },
    }));

    try {
      await Availability.bulkWrite(bulkOps, { ordered: true });
    } catch (err) {
      if (previousStatus === 'expired') {
        await Availability.deleteMany({
          bookingId: booking._id,
          status: 'booked',
        });
      }
      if (isDuplicateKeyOrWriteConflict(err)) {
        throw await buildDateConflictError(dates);
      }
      throw err;
    }

    booking.status = 'confirmed';
    booking.holdExpiresAt = null;
    if (!booking.confirmedAt) {
      booking.confirmedAt = new Date();
    }

    if (
      payload.amountPaidPaise !== undefined &&
      payload.amountPaidPaise !== null
    ) {
      const clampedPaid = Math.min(
        booking.pricing.totalAmountPaise,
        payload.amountPaidPaise
      );
      booking.pricing.amountPaidPaise = clampedPaid;
      booking.pricing.remainingBalancePaise =
        booking.pricing.totalAmountPaise - clampedPaid;

      if (clampedPaid >= booking.pricing.totalAmountPaise && clampedPaid > 0) {
        booking.paymentStatus = 'fully_paid';
      } else if (clampedPaid > 0) {
        booking.paymentStatus = 'advance_paid';
      }
    }
  } else if (nextStatus === 'rejected') {
    if (booking.status === 'confirmed' || booking.status === 'completed') {
      throw new AppError(
        'Confirmed or completed bookings cannot be rejected; use Cancel instead.',
        400,
        'INVALID_STATUS_TRANSITION'
      );
    }
    await Availability.deleteMany({ bookingId: booking._id });
    booking.status = 'rejected';
    booking.holdExpiresAt = null;
    booking.rejectionReason =
      (payload.rejectionReason || '').trim() || 'Rejected by venue owner';
  } else if (nextStatus === 'cancelled') {
    await Availability.deleteMany({ bookingId: booking._id });
    booking.status = 'cancelled';
    booking.holdExpiresAt = null;
    booking.cancelledAt = new Date();
    booking.cancellationReason =
      (payload.cancellationReason || '').trim() || 'Cancelled by venue owner';
  } else if (nextStatus === 'completed') {
    if (booking.status !== 'confirmed' && booking.status !== 'completed') {
      throw new AppError(
        'Only confirmed bookings can be marked as completed.',
        400,
        'INVALID_STATUS_TRANSITION'
      );
    }
    booking.status = 'completed';
  }

  if (payload.ownerNotes !== undefined) {
    booking.ownerNotes = (payload.ownerNotes || '').trim() || null;
  }

  await booking.save();

  await recordAudit({
    req,
    actorId: ownerUser._id,
    actorType: 'owner',
    action: 'BOOKING_STATUS_UPDATED',
    entityType: 'booking',
    entityId: booking._id,
    summary: `Owner updated booking ${booking.bookingCode} status to ${booking.status}.`,
    metadata: {
      bookingCode: booking.bookingCode,
      status: booking.status,
      paymentStatus: booking.paymentStatus,
      amountPaidPaise: booking.pricing.amountPaidPaise,
    },
  });

  const serialized = serializeBookingWithIst(booking);

  if (nextStatus === 'confirmed') {
    await scheduleNotificationTask(() =>
      sendBookingConfirmedNotifications(serialized, null)
    );
  } else if (nextStatus === 'cancelled' || nextStatus === 'rejected') {
    await scheduleNotificationTask(() =>
      sendBookingCancelledNotification(serialized)
    );
  }

  return serialized;
}
