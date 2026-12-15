import { Availability } from '../models/Availability.js';
import { Setting } from '../models/Setting.js';
import { AppError, asyncHandler } from '../middleware/errorMiddleware.js';
import { sendSuccess } from '../utils/apiResponse.js';
import {
  enumerateIsoDateRange,
  getMaxAdvanceIstDate,
  getMinBookingIstDate,
  getTodayIstDate,
} from '../utils/dateAndMoneyUtils.js';
import { recordAudit } from '../services/auditService.js';
import { expireStaleBookingHolds } from '../services/bookingService.js';

async function releaseExpiredTemporaryHolds() {
  await expireStaleBookingHolds();
}

function getMonthBounds(monthParam) {
  const target = monthParam || getTodayIstDate().slice(0, 7);
  const [year, month] = target.split('-').map(Number);
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const paddedMonth = String(month).padStart(2, '0');
  return {
    month: target,
    startDate: `${year}-${paddedMonth}-01`,
    endDate: `${year}-${paddedMonth}-${String(daysInMonth).padStart(2, '0')}`,
  };
}

export const getPublicAvailability = asyncHandler(async (req, res) => {
  await releaseExpiredTemporaryHolds();

  let startDate = req.query.startDate;
  let endDate = req.query.endDate;
  let monthLabel = req.query.month || null;

  if (!startDate || !endDate) {
    const bounds = getMonthBounds(req.query.month);
    monthLabel = bounds.month;
    startDate = bounds.startDate;
    endDate = bounds.endDate;
  }

  if (endDate < startDate) {
    throw new AppError(
      'endDate must be on or after startDate.',
      400,
      'INVALID_DATE_RANGE'
    );
  }

  // Never expose bookingId, blockReason, or customer info on public calendar API
  const entries = await Availability.find({
    date: { $gte: startDate, $lte: endDate },
  })
    .select('date status holdExpiresAt -_id')
    .sort({ date: 1 });

  const statusMap = {};
  for (const item of entries) {
    statusMap[item.date] = item.status;
  }

  return sendSuccess(res, {
    message: 'Calendar availability retrieved.',
    data: {
      month: monthLabel,
      startDate,
      endDate,
      entries,
      statusMap,
    },
  });
});

export const getAdminAvailability = asyncHandler(async (req, res) => {
  await releaseExpiredTemporaryHolds();

  let startDate = req.query.startDate;
  let endDate = req.query.endDate;
  let monthLabel = req.query.month || null;

  if (!startDate || !endDate) {
    const bounds = getMonthBounds(req.query.month);
    monthLabel = bounds.month;
    startDate = bounds.startDate;
    endDate = bounds.endDate;
  }

  if (endDate < startDate) {
    throw new AppError(
      'endDate must be on or after startDate.',
      400,
      'INVALID_DATE_RANGE'
    );
  }

  const entries = await Availability.find({
    date: { $gte: startDate, $lte: endDate },
  })
    .populate(
      'bookingId',
      'bookingCode eventNameSnapshot customer.fullName customer.mobile startDate endDate status'
    )
    .sort({ date: 1 });

  const detailsByDate = {};
  for (const item of entries) {
    detailsByDate[item.date] = {
      date: item.date,
      status: item.status,
      blockReason: item.blockReason,
      holdExpiresAt: item.holdExpiresAt,
      booking: item.bookingId || null,
    };
  }

  return sendSuccess(res, {
    message: 'Owner calendar availability retrieved.',
    data: {
      month: monthLabel,
      startDate,
      endDate,
      entries,
      detailsByDate,
    },
  });
});

export const checkDateRangeAvailability = asyncHandler(async (req, res) => {
  await releaseExpiredTemporaryHolds();

  const { startDate, endDate } = req.query;
  const allDates = enumerateIsoDateRange(startDate, endDate);

  const [conflicts, settings] = await Promise.all([
    Availability.find({
      date: { $gte: startDate, $lte: endDate },
    })
      .select('date status -_id')
      .sort({ date: 1 }),
    Setting.findOne({ key: 'main' }).lean(),
  ]);

  const todayIst = getTodayIstDate();
  const minBookingNoticeDays = settings?.bookingConfig?.minBookingNoticeDays ?? 10;
  const maxBookingAdvanceMonths =
    settings?.bookingConfig?.maxBookingAdvanceMonths ?? 18;
  const maxDaysPerBooking = settings?.bookingConfig?.maxDaysPerBooking ?? 10;
  const minOnlineBookingDate = getMinBookingIstDate(minBookingNoticeDays);
  const maxOnlineBookingDate = getMaxAdvanceIstDate(maxBookingAdvanceMonths);

  let windowError = null;
  if (startDate < todayIst) {
    windowError = 'Celebration start date cannot be in the past.';
  } else if (startDate < minOnlineBookingDate) {
    windowError = `Online bookings require at least ${minBookingNoticeDays} days advance notice (earliest online date: ${minOnlineBookingDate}).`;
  } else if (endDate > maxOnlineBookingDate) {
    windowError = `Online bookings are open up to ${maxBookingAdvanceMonths} months in advance (until ${maxOnlineBookingDate}).`;
  } else if (allDates.length > maxDaysPerBooking) {
    windowError = `Online bookings support up to ${maxDaysPerBooking} consecutive days.`;
  }

  return sendSuccess(res, {
    message: 'Date range availability checked.',
    data: {
      startDate,
      endDate,
      totalDays: allDates.length,
      available: conflicts.length === 0,
      unavailableDates: conflicts,
      withinBookingWindow: !windowError,
      windowError,
      minBookingNoticeDays,
      minOnlineBookingDate,
      maxOnlineBookingDate,
      maxDaysPerBooking,
    },
  });
});

export const blockDates = asyncHandler(async (req, res) => {
  await releaseExpiredTemporaryHolds();

  const uniqueDates = [...new Set(req.body.dates)].sort();
  const reason = req.body.reason || 'Blocked by owner';

  const existingLocks = await Availability.find({
    date: { $in: uniqueDates },
    status: { $in: ['booked', 'temporary_hold'] },
  });

  if (existingLocks.length > 0) {
    throw new AppError(
      'One or more dates already have an active booking or hold and cannot be blocked.',
      409,
      'DATE_CONFLICT',
      existingLocks.map((d) => ({ field: d.date, message: `Status: ${d.status}` }))
    );
  }

  const bulkOps = uniqueDates.map((isoDate) => ({
    updateOne: {
      filter: { date: isoDate },
      update: {
        $set: {
          date: isoDate,
          status: 'blocked',
          blockReason: reason,
          updatedBy: req.user._id,
          bookingId: null,
          holdExpiresAt: null,
        },
      },
      upsert: true,
    },
  }));

  await Availability.bulkWrite(bulkOps);

  await recordAudit({
    req,
    action: 'DATES_BLOCKED',
    entityType: 'availability',
    summary: `Owner blocked ${uniqueDates.length} calendar date(s).`,
    metadata: { dates: uniqueDates, reason },
  });

  return sendSuccess(res, {
    message: 'Selected dates blocked.',
    data: { blockedDates: uniqueDates },
  });
});

export const unblockDates = asyncHandler(async (req, res) => {
  await releaseExpiredTemporaryHolds();
  const uniqueDates = [...new Set(req.body.dates)].sort();

  const result = await Availability.deleteMany({
    date: { $in: uniqueDates },
    status: 'blocked',
  });

  await recordAudit({
    req,
    action: 'DATES_UNBLOCKED',
    entityType: 'availability',
    summary: `Owner unblocked ${result.deletedCount} calendar date(s).`,
    metadata: { dates: uniqueDates },
  });

  return sendSuccess(res, {
    message: 'Manual blocks removed from selected dates.',
    data: { removedCount: result.deletedCount },
  });
});
