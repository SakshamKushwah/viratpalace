import { asyncHandler } from '../middleware/errorMiddleware.js';
import { sendSuccess } from '../utils/apiResponse.js';
import {
  createRazorpayOrderForBooking,
  listAdminPayments,
  recordRazorpayPaymentFailure,
  verifyRazorpayPayment,
} from '../services/paymentService.js';

export const createPaymentOrder = asyncHandler(async (req, res) => {
  const orderConfig = await createRazorpayOrderForBooking({
    bookingId: req.body.bookingId,
    bookingCode: req.body.bookingCode,
    req,
  });

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Razorpay Test Mode advance payment order initialized.',
    data: { order: orderConfig },
  });
});

export const verifyPayment = asyncHandler(async (req, res) => {
  const result = await verifyRazorpayPayment({
    bookingId: req.body.bookingId,
    bookingCode: req.body.bookingCode,
    razorpay_order_id: req.body.razorpay_order_id,
    razorpay_payment_id: req.body.razorpay_payment_id,
    razorpay_signature: req.body.razorpay_signature,
    req,
  });

  return sendSuccess(res, {
    message: result.alreadyVerified
      ? 'Payment was already verified; booking is confirmed.'
      : 'Payment verified and booking confirmed.',
    data: {
      booking: result.booking,
      payment: result.payment,
      alreadyVerified: Boolean(result.alreadyVerified),
    },
  });
});

export const reportPaymentFailure = asyncHandler(async (req, res) => {
  const result = await recordRazorpayPaymentFailure({
    bookingId: req.body.bookingId,
    bookingCode: req.body.bookingCode,
    razorpay_order_id: req.body.razorpay_order_id,
    razorpay_payment_id: req.body.razorpay_payment_id,
    action: req.body.action,
    reason: req.body.reason,
    req,
  });

  return sendSuccess(res, {
    message:
      req.body.action === 'cancelled'
        ? 'Payment checkout cancelled; temporary hold remains active until expiry.'
        : 'Payment failure recorded; you may retry before the hold expires.',
    data: result,
  });
});

export const getAdminPayments = asyncHandler(async (req, res) => {
  const result = await listAdminPayments(req.query);

  return sendSuccess(res, {
    message: 'Payment records retrieved.',
    data: { payments: result.payments },
    meta: result.meta,
  });
});
