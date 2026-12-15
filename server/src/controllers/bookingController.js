import { Booking } from '../models/Booking.js';
import { Payment } from '../models/Payment.js';
import { AppError, asyncHandler } from '../middleware/errorMiddleware.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { serializePaymentWithIst } from '../services/paymentService.js';
import {
  createCustomerBookingHold,
  createOwnerManualBooking,
  expireStaleBookingHolds,
  getPublicBookingStatusByCode,
  serializeBookingWithIst,
  updateOwnerBookingStatus,
} from '../services/bookingService.js';

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export const createBookingHold = asyncHandler(async (req, res) => {
  const booking = await createCustomerBookingHold({
    payload: req.body,
    req,
  });

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Temporary booking hold created.',
    data: { booking },
  });
});

export const getBookingStatusByCode = asyncHandler(async (req, res) => {
  const booking = await getPublicBookingStatusByCode(req.params.bookingCode);

  return sendSuccess(res, {
    message: 'Booking status retrieved.',
    data: { booking },
  });
});

export const listAdminBookings = asyncHandler(async (req, res) => {
  await expireStaleBookingHolds();

  const { status, eventId, search, startDate, endDate, page, limit } = req.query;
  const filter = {};

  if (status) filter.status = status;
  if (eventId) filter.eventId = eventId;
  if (startDate) filter.endDate = { $gte: startDate };
  if (endDate) filter.startDate = { $lte: endDate };

  if (search) {
    const rx = new RegExp(escapeRegex(search), 'i');
    filter.$or = [
      { bookingCode: rx },
      { 'customer.fullName': rx },
      { 'customer.mobile': rx },
      { 'customer.email': rx },
      { eventNameSnapshot: rx },
    ];
  }

  const skip = (page - 1) * limit;
  const [bookings, total] = await Promise.all([
    Booking.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    Booking.countDocuments(filter),
  ]);

  return sendSuccess(res, {
    message: 'Bookings retrieved.',
    data: {
      bookings: bookings.map((b) => serializeBookingWithIst(b)),
    },
    meta: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  });
});

export const getAdminBookingById = asyncHandler(async (req, res) => {
  await expireStaleBookingHolds();

  const booking = await Booking.findById(req.params.id);
  if (!booking) {
    throw new AppError('Booking record not found.', 404, 'BOOKING_NOT_FOUND');
  }

  const payments = await Payment.find({ bookingId: booking._id }).sort({
    createdAt: -1,
  });

  return sendSuccess(res, {
    message: 'Booking detail retrieved.',
    data: {
      booking: serializeBookingWithIst(booking, {
        payments: payments.map(serializePaymentWithIst),
      }),
    },
  });
});

export const createManualBooking = asyncHandler(async (req, res) => {
  const booking = await createOwnerManualBooking({
    payload: req.body,
    ownerUser: req.user,
    req,
  });

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Manual booking created.',
    data: { booking },
  });
});

export const updateBookingStatus = asyncHandler(async (req, res) => {
  const booking = await updateOwnerBookingStatus({
    bookingId: req.params.id,
    payload: req.body,
    ownerUser: req.user,
    req,
  });

  return sendSuccess(res, {
    message: `Booking status updated to ${booking.status}.`,
    data: { booking },
  });
});
