import express, { Router } from 'express';
import { receiveRazorpayWebhook } from '../controllers/webhookController.js';
import { requireDbConnection } from '../middleware/dbReadyMiddleware.js';

const router = Router();

// Parse raw unparsed JSON bytes strictly as a Buffer for HMAC-SHA256 verification
router.post(
  '/razorpay',
  requireDbConnection,
  express.raw({ type: 'application/json', limit: '1mb' }),
  receiveRazorpayWebhook
);

export default router;
