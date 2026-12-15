import { asyncHandler } from '../middleware/errorMiddleware.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { handleRazorpayWebhook } from '../services/paymentService.js';

export const receiveRazorpayWebhook = asyncHandler(async (req, res) => {
  const signatureHeader = req.get('x-razorpay-signature') || '';
  const eventIdHeader = req.get('x-razorpay-event-id') || '';

  const outcome = await handleRazorpayWebhook({
    rawBodyBuffer: req.body,
    signatureHeader,
    eventIdHeader,
    req,
  });

  return sendSuccess(res, {
    message: 'Webhook processed.',
    data: outcome,
  });
});
