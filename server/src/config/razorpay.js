import Razorpay from 'razorpay';
import { env } from './env.js';
import { AppError } from '../middleware/errorMiddleware.js';

let singletonClient = null;
let testClientOverride = null;

export function setRazorpayClientForTesting(mockClient) {
  testClientOverride = mockClient;
}

export function getPublicRazorpayKeyId() {
  if (testClientOverride?.publicKeyId) {
    return testClientOverride.publicKeyId;
  }
  if (!env.IS_RAZORPAY_CONFIGURED) {
    return null;
  }
  if (!env.RAZORPAY_KEY_ID.startsWith('rzp_test_')) {
    throw new AppError(
      'Live Razorpay keys are disabled. Only Test Mode (rzp_test_*) is allowed.',
      503,
      'RAZORPAY_LIVE_MODE_BLOCKED'
    );
  }
  return env.RAZORPAY_KEY_ID;
}

export function getRazorpayClient() {
  if (testClientOverride) {
    return testClientOverride;
  }

  if (!env.IS_RAZORPAY_CONFIGURED) {
    throw new AppError(
      'Online payment gateway is not configured on the server yet.',
      503,
      'PAYMENT_GATEWAY_NOT_CONFIGURED'
    );
  }

  if (!env.RAZORPAY_KEY_ID.startsWith('rzp_test_')) {
    throw new AppError(
      'Live Razorpay keys are disabled. Only Test Mode (rzp_test_*) is allowed.',
      503,
      'RAZORPAY_LIVE_MODE_BLOCKED'
    );
  }

  if (!singletonClient) {
    singletonClient = new Razorpay({
      key_id: env.RAZORPAY_KEY_ID,
      key_secret: env.RAZORPAY_KEY_SECRET,
    });
  }

  return singletonClient;
}
