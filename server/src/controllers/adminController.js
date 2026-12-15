import { Booking } from '../models/Booking.js';
import { Meeting } from '../models/Meeting.js';
import { Payment } from '../models/Payment.js';
import { asyncHandler } from '../middleware/errorMiddleware.js';
import { sendSuccess } from '../utils/apiResponse.js';
import {
  formatIstDateTime,
  getTodayIstDate,
  paiseToRupees,
} from '../utils/dateAndMoneyUtils.js';
import { expireStaleBookingHolds } from '../services/bookingService.js';

export const getAdminOverview = asyncHandler(async (_req, res) => {
  await expireStaleBookingHolds();
  const todayIst = getTodayIstDate();

  const [
    totalBookings,
    confirmedBookingsCount,
    pendingHoldsCount,
    upcomingBookingsCount,
    pendingMeetingsCount,
    upcomingBookings,
    recentBookings,
    bookingValueAgg,
    paymentAgg,
    monthlyBookingAgg,
  ] = await Promise.all([
    Booking.countDocuments(),
    Booking.countDocuments({ status: 'confirmed' }),
    Booking.countDocuments({ status: 'pending_hold' }),
    Booking.countDocuments({
      status: 'confirmed',
      endDate: { $gte: todayIst },
    }),
    Meeting.countDocuments({ status: 'pending' }),
    Booking.find({
      status: 'confirmed',
      endDate: { $gte: todayIst },
    })
      .select(
        'bookingCode customer.fullName customer.mobile eventNameSnapshot startDate endDate totalDays expectedGuests status paymentStatus pricing.totalAmountPaise pricing.remainingBalancePaise'
      )
      .sort({ startDate: 1 })
      .limit(5),
    Booking.find()
      .select(
        'bookingCode customer.fullName eventNameSnapshot startDate endDate status paymentStatus pricing.totalAmountPaise createdAt'
      )
      .sort({ createdAt: -1 })
      .limit(6),
    Booking.aggregate([
      { $match: { status: 'confirmed' } },
      {
        $group: {
          _id: null,
          confirmedTotalValuePaise: { $sum: '$pricing.totalAmountPaise' },
          amountPaidOnBookingsPaise: { $sum: '$pricing.amountPaidPaise' },
          outstandingBalancePaise: { $sum: '$pricing.remainingBalancePaise' },
        },
      },
    ]),
    Payment.aggregate([
      {
        $group: {
          _id: '$status',
          totalPaise: { $sum: '$amountPaise' },
          count: { $sum: 1 },
        },
      },
    ]),
    Booking.aggregate([
      {
        $group: {
          _id: { $substrBytes: ['$startDate', 0, 7] },
          totalBookings: { $sum: 1 },
          confirmedBookings: {
            $sum: { $cond: [{ $eq: ['$status', 'confirmed'] }, 1, 0] },
          },
          confirmedValuePaise: {
            $sum: {
              $cond: [
                { $eq: ['$status', 'confirmed'] },
                '$pricing.totalAmountPaise',
                0,
              ],
            },
          },
        },
      },
      { $sort: { _id: -1 } },
      { $limit: 12 },
    ]),
  ]);

  const bookingTotals = bookingValueAgg[0] || {
    confirmedTotalValuePaise: 0,
    amountPaidOnBookingsPaise: 0,
    outstandingBalancePaise: 0,
  };

  let capturedPaymentsPaise = 0;
  let refundedPaymentsPaise = 0;
  let capturedPaymentsCount = 0;

  for (const row of paymentAgg) {
    if (row._id === 'captured') {
      capturedPaymentsPaise = row.totalPaise;
      capturedPaymentsCount = row.count;
    } else if (row._id === 'refunded') {
      refundedPaymentsPaise = row.totalPaise;
    }
  }

  return sendSuccess(res, {
    message: 'Dashboard overview analytics retrieved.',
    data: {
      counts: {
        totalBookings,
        confirmedBookings: confirmedBookingsCount,
        pendingHolds: pendingHoldsCount,
        upcomingBookings: upcomingBookingsCount,
        pendingMeetings: pendingMeetingsCount,
      },
      revenue: {
        confirmedTotalValuePaise: bookingTotals.confirmedTotalValuePaise,
        confirmedTotalValueRupees: paiseToRupees(
          bookingTotals.confirmedTotalValuePaise
        ),
        capturedPaymentsPaise,
        capturedPaymentsRupees: paiseToRupees(capturedPaymentsPaise),
        capturedPaymentsCount,
        refundedPaymentsPaise,
        outstandingBalancePaise: bookingTotals.outstandingBalancePaise,
        outstandingBalanceRupees: paiseToRupees(
          bookingTotals.outstandingBalancePaise
        ),
      },
      upcomingBookings: upcomingBookings.map((b) => b.toJSON()),
      recentBookings: recentBookings.map((b) => ({
        ...b.toJSON(),
        createdAtIst: formatIstDateTime(b.createdAt),
      })),
      monthlyOverview: monthlyBookingAgg
        .map((m) => ({
          month: m._id,
          totalBookings: m.totalBookings,
          confirmedBookings: m.confirmedBookings,
          confirmedValuePaise: m.confirmedValuePaise,
          confirmedValueRupees: paiseToRupees(m.confirmedValuePaise),
        }))
        .reverse(),
    },
  });
});

export const listAdminCustomers = asyncHandler(async (req, res) => {
  await expireStaleBookingHolds();
  const { search, source, page, limit } = req.query;

  const [bookings, meetings] = await Promise.all([
    source === 'meetings'
      ? Promise.resolve([])
      : Booking.find()
          .select(
            'bookingCode customer eventNameSnapshot startDate endDate status pricing.totalAmountPaise createdAt'
          )
          .sort({ createdAt: -1 })
          .lean(),
    source === 'bookings'
      ? Promise.resolve([])
      : Meeting.find()
          .select(
            'meetingCode customerName phone email preferredDate scheduledDate purpose status createdAt'
          )
          .sort({ createdAt: -1 })
          .lean(),
  ]);

  const customerMap = new Map();

  const normalizeKey = (email, phone) => {
    const cleanEmail = (email || '').trim().toLowerCase();
    const cleanPhone = (phone || '').replace(/\D/g, '').slice(-10);
    return cleanEmail || cleanPhone || null;
  };

  for (const b of bookings) {
    const key = normalizeKey(b.customer?.email, b.customer?.mobile);
    if (!key) continue;

    if (!customerMap.has(key)) {
      customerMap.set(key, {
        key,
        name: b.customer.fullName,
        email: b.customer.email,
        phone: b.customer.mobile,
        bookingsCount: 0,
        confirmedBookingsCount: 0,
        meetingsCount: 0,
        confirmedValuePaise: 0,
        lastInteractionAt: b.createdAt,
        bookings: [],
        meetings: [],
      });
    }

    const record = customerMap.get(key);
    record.bookingsCount += 1;
    if (b.status === 'confirmed') {
      record.confirmedBookingsCount += 1;
      record.confirmedValuePaise += b.pricing?.totalAmountPaise || 0;
    }
    if (b.createdAt > record.lastInteractionAt) {
      record.lastInteractionAt = b.createdAt;
    }
    if (record.bookings.length < 5) {
      record.bookings.push({
        id: b._id,
        bookingCode: b.bookingCode,
        eventName: b.eventNameSnapshot,
        startDate: b.startDate,
        endDate: b.endDate,
        status: b.status,
      });
    }
  }

  for (const m of meetings) {
    const key = normalizeKey(m.email, m.phone);
    if (!key) continue;

    if (!customerMap.has(key)) {
      customerMap.set(key, {
        key,
        name: m.customerName,
        email: m.email,
        phone: m.phone,
        bookingsCount: 0,
        confirmedBookingsCount: 0,
        meetingsCount: 0,
        confirmedValuePaise: 0,
        lastInteractionAt: m.createdAt,
        bookings: [],
        meetings: [],
      });
    }

    const record = customerMap.get(key);
    record.meetingsCount += 1;
    if (m.createdAt > record.lastInteractionAt) {
      record.lastInteractionAt = m.createdAt;
    }
    if (record.meetings.length < 5) {
      record.meetings.push({
        id: m._id,
        meetingCode: m.meetingCode,
        purpose: m.purpose,
        date: m.scheduledDate || m.preferredDate,
        status: m.status,
      });
    }
  }

  let customers = Array.from(customerMap.values()).sort(
    (a, b) => new Date(b.lastInteractionAt) - new Date(a.lastInteractionAt)
  );

  if (search) {
    const q = search.trim().toLowerCase();
    customers = customers.filter(
      (c) =>
        c.name?.toLowerCase().includes(q) ||
        c.email?.toLowerCase().includes(q) ||
        c.phone?.toLowerCase().includes(q)
    );
  }

  const total = customers.length;
  const start = (page - 1) * limit;
  const paged = customers.slice(start, start + limit).map((c) => ({
    ...c,
    lastInteractionAtIst: formatIstDateTime(c.lastInteractionAt),
  }));

  return sendSuccess(res, {
    message: 'Customer directory retrieved.',
    data: {
      customers: paged,
    },
    meta: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  });
});
