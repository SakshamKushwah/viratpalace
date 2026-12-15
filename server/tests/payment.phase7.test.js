import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET =
  'test-only-phase7-payment-jwt-secret-minimum-32-chars';

import app from '../src/app.js';
import { connectDB } from '../src/config/db.js';
import { setRazorpayClientForTesting } from '../src/config/razorpay.js';
import {
  computeRazorpayOrderPaymentHmac,
  computeRazorpayWebhookHmac,
} from '../src/utils/cryptoUtils.js';
import {
  AuditLog,
  Availability,
  Booking,
  Payment,
  User,
} from '../src/models/index.js';
import { handleRazorpayWebhook } from '../src/services/paymentService.js';

const MOCK_PUBLIC_KEY_ID = 'rzp_test_MockPhase7Key01';
const MOCK_KEY_SECRET = 'mock_phase7_test_secret_do_not_expose';
const MOCK_WEBHOOK_SECRET = 'mock_phase7_webhook_secret_key_2026';

let mongoServer;
let ownerCookie;
let eventId;
let orderCounter = 1;
const mockGatewayPayments = new Map();

function installMockRazorpayClient() {
  setRazorpayClientForTesting({
    publicKeyId: MOCK_PUBLIC_KEY_ID,
    keySecret: MOCK_KEY_SECRET,
    orders: {
      async create({ amount, currency, receipt, notes }) {
        const id = `order_testPhase7_${orderCounter++}`;
        return {
          id,
          entity: 'order',
          amount,
          amount_paid: 0,
          amount_due: amount,
          currency,
          receipt,
          status: 'created',
          notes,
        };
      },
    },
    payments: {
      async fetch(paymentId) {
        if (!mockGatewayPayments.has(paymentId)) {
          throw new Error(`Payment ${paymentId} not found`);
        }
        return mockGatewayPayments.get(paymentId);
      },
    },
  });
}

async function createSampleHold(startDate, endDate = startDate, suffix = '1') {
  const res = await request(app)
    .post('/api/v1/bookings/hold')
    .send({
      eventId,
      startDate,
      endDate,
      expectedGuests: 300,
      customer: {
        fullName: `Phase7 Guest ${suffix}`,
        mobile: `987650001${suffix.slice(-1)}`,
        email: `guest${suffix}@example.com`,
      },
      policyConsent: true,
    });
  expect(res.status).toBe(201);
  return res.body.data.booking;
}

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await connectDB(mongoServer.getUri());
  installMockRazorpayClient();

  const passwordHash = await User.hashPassword('Phase7Owner#Pass2026!');
  await User.create({
    name: 'Virat Palace Owner',
    email: 'owner.phase7@viratpalace.test',
    passwordHash,
    role: 'owner',
  });

  const loginRes = await request(app).post('/api/v1/auth/login').send({
    email: 'owner.phase7@viratpalace.test',
    password: 'Phase7Owner#Pass2026!',
  });
  ownerCookie = loginRes.headers['set-cookie'];

  // Create priced event: ₹1,60,000 / day = 16,000,000 paise
  const evtRes = await request(app)
    .post('/api/v1/events')
    .set('Cookie', ownerCookie)
    .send({
      name: 'Marriage',
      slug: 'marriage',
      description: 'Full estate wedding celebration.',
      basePricePaise: 16000000,
      isPriceConfigured: true,
    });
  eventId = evtRes.body.data.event._id;
});

beforeEach(() => {
  installMockRazorpayClient();
});

afterAll(async () => {
  setRazorpayClientForTesting(null);
  if (mongoose.connection.readyState !== 0) {
    await mongoose.connection.dropDatabase();
    await mongoose.connection.close();
  }
  if (mongoServer) {
    await mongoServer.stop();
  }
});

describe('Phase 7 Razorpay Test Mode Payment, Signature, Tampering & Webhook Suite', () => {
  it('Blocks client amount injection and rejects order creation when advance deposit rule is unconfigured', async () => {
    // Ensure advance is initially unconfigured
    await request(app)
      .patch('/api/v1/settings')
      .set('Cookie', ownerCookie)
      .send({
        bookingConfig: {
          advancePaymentType: 'percentage',
          advancePercentage: null,
          isAdvanceConfigured: false,
          bookingHoldMinutes: 15,
        },
      });

    const hold = await createSampleHold('2027-05-05', '2027-05-05', '1');

    // Attempt to inject client-side amountPaise -> rejected by .strict() Zod schema
    const tamperBodyRes = await request(app)
      .post('/api/v1/payments/create-order')
      .send({
        bookingId: hold._id,
        bookingCode: hold.bookingCode,
        amountPaise: 100,
      });
    expect(tamperBodyRes.status).toBe(400);
    expect(tamperBodyRes.body.error.code).toBe('VALIDATION_ERROR');

    // Unconfigured advance rule -> 422 ADVANCE_PAYMENT_NOT_CONFIGURED
    const unconfiguredOrderRes = await request(app)
      .post('/api/v1/payments/create-order')
      .send({
        bookingId: hold._id,
        bookingCode: hold.bookingCode,
      });
    expect(unconfiguredOrderRes.status).toBe(422);
    expect(unconfiguredOrderRes.body.error.code).toBe(
      'ADVANCE_PAYMENT_NOT_CONFIGURED'
    );

    // Now configure official 25% advance deposit rule for remaining tests
    const cfgRes = await request(app)
      .patch('/api/v1/settings')
      .set('Cookie', ownerCookie)
      .send({
        bookingConfig: {
          advancePaymentType: 'percentage',
          advancePercentage: 25,
          isAdvanceConfigured: true,
          bookingHoldMinutes: 15,
        },
      });
    expect(cfgRes.status).toBe(200);
  });

  it('Creates authoritative Test Mode order, hides secret, reuses open order idempotently, and handles cancel/fail/retry/expired states', async () => {
    const hold = await createSampleHold('2027-05-10', '2027-05-10', '2');
    // Authoritative 25% of 16,000,000 paise = 4,000,000 paise (₹40,000)
    expect(hold.pricing.advanceAmountPaise).toBe(4000000);

    const orderRes1 = await request(app)
      .post('/api/v1/payments/create-order')
      .send({
        bookingId: hold._id,
        bookingCode: hold.bookingCode,
      });
    expect(orderRes1.status).toBe(201);
    const order1 = orderRes1.body.data.order;
    expect(order1.amountPaise).toBe(4000000);
    expect(order1.currency).toBe('INR');
    expect(order1.razorpayKeyId).toBe(MOCK_PUBLIC_KEY_ID);
    expect(order1.isTestMode).toBe(true);
    expect(JSON.stringify(orderRes1.body)).not.toContain(MOCK_KEY_SECRET);

    // Calling create-order again while order1 is still `created` reuses order1 idempotently
    const orderResReuse = await request(app)
      .post('/api/v1/payments/create-order')
      .send({
        bookingId: hold._id,
        bookingCode: hold.bookingCode,
      });
    expect(orderResReuse.status).toBe(201);
    expect(orderResReuse.body.data.order.orderId).toBe(order1.orderId);

    // Customer closes Checkout modal (action: 'cancelled') -> hold stays active (`pending_hold`)
    const cancelModalRes = await request(app)
      .post('/api/v1/payments/failure')
      .send({
        bookingId: hold._id,
        bookingCode: hold.bookingCode,
        razorpay_order_id: order1.orderId,
        action: 'cancelled',
        reason: 'User dismissed modal',
      });
    expect(cancelModalRes.status).toBe(200);
    expect(cancelModalRes.body.data.booking.status).toBe('pending_hold');
    expect(cancelModalRes.body.data.payment.status).toBe('cancelled');

    // Customer retries -> new order created; simulated payment failure marks booking `payment_failed`
    const orderRes2 = await request(app)
      .post('/api/v1/payments/create-order')
      .send({
        bookingId: hold._id,
        bookingCode: hold.bookingCode,
      });
    const order2 = orderRes2.body.data.order;
    expect(order2.orderId).not.toBe(order1.orderId);

    const failRes = await request(app)
      .post('/api/v1/payments/failure')
      .send({
        bookingId: hold._id,
        bookingCode: hold.bookingCode,
        razorpay_order_id: order2.orderId,
        razorpay_payment_id: 'pay_failed_attempt_1',
        action: 'failed',
        reason: 'Bank declined UPI transaction',
      });
    expect(failRes.status).toBe(200);
    expect(failRes.body.data.booking.status).toBe('payment_failed');
    expect(failRes.body.data.booking.paymentStatus).toBe('failed');

    // Once hold expires, create-order rejects with 409 BOOKING_HOLD_EXPIRED and releases calendar lock
    const pastExpiry = new Date(Date.now() - 60_000);
    await Booking.updateOne(
      { _id: hold._id },
      { $set: { holdExpiresAt: pastExpiry } }
    );
    await Availability.updateMany(
      { bookingId: hold._id },
      { $set: { holdExpiresAt: pastExpiry } }
    );

    const expiredOrderAttempt = await request(app)
      .post('/api/v1/payments/create-order')
      .send({
        bookingId: hold._id,
        bookingCode: hold.bookingCode,
      });
    expect(expiredOrderAttempt.status).toBe(409);
    expect(expiredOrderAttempt.body.error.code).toBe('BOOKING_HOLD_EXPIRED');

    const checkReleased = await request(app).get(
      '/api/v1/availability/check?startDate=2027-05-10&endDate=2027-05-10'
    );
    expect(checkReleased.body.data.available).toBe(true);
  });

  it('Rejects forged signatures, cross-booking order substitution, and gateway amount tampering; confirms booking ONLY after valid verification and blocks duplicate payment', async () => {
    const holdA = await createSampleHold('2027-05-15', '2027-05-16', '3'); // 2 days = 32,000,000 total; 25% advance = 8,000,000 paise
    const holdB = await createSampleHold('2027-05-18', '2027-05-18', '4'); // 1 day = 16,000,000 total; 25% advance = 4,000,000 paise

    const orderARes = await request(app)
      .post('/api/v1/payments/create-order')
      .send({ bookingId: holdA._id, bookingCode: holdA.bookingCode });
    const orderA = orderARes.body.data.order;
    expect(orderA.amountPaise).toBe(8000000);

    const orderBRes = await request(app)
      .post('/api/v1/payments/create-order')
      .send({ bookingId: holdB._id, bookingCode: holdB.bookingCode });
    const orderB = orderBRes.body.data.order;

    // 1. Cross-booking order substitution (submitting cheaper orderB against holdA)
    const sigForB = computeRazorpayOrderPaymentHmac({
      orderId: orderB.orderId,
      paymentId: 'pay_cross_sub_01',
      keySecret: MOCK_KEY_SECRET,
    });
    const crossSubRes = await request(app)
      .post('/api/v1/payments/verify')
      .send({
        bookingId: holdA._id,
        bookingCode: holdA.bookingCode,
        razorpay_order_id: orderB.orderId,
        razorpay_payment_id: 'pay_cross_sub_01',
        razorpay_signature: sigForB,
      });
    expect(crossSubRes.status).toBe(400);
    expect(crossSubRes.body.error.code).toBe('PAYMENT_ORDER_MISMATCH');

    // 2. Forged signature on orderA -> 400 INVALID_PAYMENT_SIGNATURE, booking stays pending_hold
    const forgedRes = await request(app)
      .post('/api/v1/payments/verify')
      .send({
        bookingId: holdA._id,
        bookingCode: holdA.bookingCode,
        razorpay_order_id: orderA.orderId,
        razorpay_payment_id: 'pay_valid_01',
        razorpay_signature: '0'.repeat(64),
      });
    expect(forgedRes.status).toBe(400);
    expect(forgedRes.body.error.code).toBe('INVALID_PAYMENT_SIGNATURE');

    const stillPending = await Booking.findById(holdA._id);
    expect(stillPending.status).toBe('pending_hold');

    // 3. Gateway amount-tampering detection (valid HMAC, but remote gateway reports tampered 10000 paise instead of 8000000)
    const paymentIdTampered = 'pay_tampered_amt_01';
    mockGatewayPayments.set(paymentIdTampered, {
      id: paymentIdTampered,
      order_id: orderA.orderId,
      amount: 10000, // tampered!
      currency: 'INR',
      status: 'captured',
      method: 'upi',
    });
    const validSigTamperedAmt = computeRazorpayOrderPaymentHmac({
      orderId: orderA.orderId,
      paymentId: paymentIdTampered,
      keySecret: MOCK_KEY_SECRET,
    });
    const amtMismatchRes = await request(app)
      .post('/api/v1/payments/verify')
      .send({
        bookingId: holdA._id,
        bookingCode: holdA.bookingCode,
        razorpay_order_id: orderA.orderId,
        razorpay_payment_id: paymentIdTampered,
        razorpay_signature: validSigTamperedAmt,
      });
    expect(amtMismatchRes.status).toBe(400);
    expect(amtMismatchRes.body.error.code).toBe('PAYMENT_AMOUNT_MISMATCH');

    // 4. Genuine verified payment confirms booking & locks calendar dates as `booked`
    const paymentIdGood = 'pay_verified_good_01';
    mockGatewayPayments.set(paymentIdGood, {
      id: paymentIdGood,
      order_id: orderA.orderId,
      amount: 8000000,
      currency: 'INR',
      status: 'captured',
      method: 'upi',
    });
    const validSigGood = computeRazorpayOrderPaymentHmac({
      orderId: orderA.orderId,
      paymentId: paymentIdGood,
      keySecret: MOCK_KEY_SECRET,
    });

    const verifyOk = await request(app)
      .post('/api/v1/payments/verify')
      .send({
        bookingId: holdA._id,
        bookingCode: holdA.bookingCode,
        razorpay_order_id: orderA.orderId,
        razorpay_payment_id: paymentIdGood,
        razorpay_signature: validSigGood,
      });
    expect(verifyOk.status).toBe(200);
    expect(verifyOk.body.data.booking.status).toBe('confirmed');
    expect(verifyOk.body.data.booking.paymentStatus).toBe('advance_paid');
    expect(verifyOk.body.data.booking.pricing.amountPaidPaise).toBe(8000000);
    expect(verifyOk.body.data.booking.pricing.remainingBalancePaise).toBe(
      24000000
    );
    expect(verifyOk.body.data.payment.gatewaySignature).toBeUndefined();

    // Calendar upgraded to `booked`
    const calRes = await request(app).get('/api/v1/availability?month=2027-05');
    expect(calRes.body.data.statusMap['2027-05-15']).toBe('booked');
    expect(calRes.body.data.statusMap['2027-05-16']).toBe('booked');

    // 5. Idempotent replay of exact same payment verification does not double-credit amountPaidPaise
    const replayVerify = await request(app)
      .post('/api/v1/payments/verify')
      .send({
        bookingId: holdA._id,
        bookingCode: holdA.bookingCode,
        razorpay_order_id: orderA.orderId,
        razorpay_payment_id: paymentIdGood,
        razorpay_signature: validSigGood,
      });
    expect(replayVerify.status).toBe(200);
    expect(replayVerify.body.data.alreadyVerified).toBe(true);
    expect(replayVerify.body.data.booking.pricing.amountPaidPaise).toBe(
      8000000
    );

    // 6. Duplicate second payment order attempt on confirmed booking is blocked with 409
    const dupOrderRes = await request(app)
      .post('/api/v1/payments/create-order')
      .send({ bookingId: holdA._id, bookingCode: holdA.bookingCode });
    expect(dupOrderRes.status).toBe(409);
    expect(dupOrderRes.body.error.code).toBe('PAYMENT_ALREADY_COMPLETED');
  });

  it('Enforces webhook secret boundary, verifies raw-body HMAC, processes webhooks idempotently, and prevents double-booking on late post-expiry captures', async () => {
    // 1. HTTP route boundary check when RAZORPAY_WEBHOOK_SECRET is empty in test env -> 503 WEBHOOK_SECRET_NOT_CONFIGURED
    const unconfiguredWebhookHttp = await request(app)
      .post('/api/v1/webhooks/razorpay')
      .set('Content-Type', 'application/json')
      .set('x-razorpay-signature', 'abcd1234')
      .send(JSON.stringify({ event: 'payment.captured' }));
    expect(unconfiguredWebhookHttp.status).toBe(503);
    expect(unconfiguredWebhookHttp.body.error.code).toBe(
      'WEBHOOK_SECRET_NOT_CONFIGURED'
    );

    // 2. Test verified raw-body webhook capture & idempotency
    const holdW = await createSampleHold('2027-06-02', '2027-06-02', '5');
    const orderWRes = await request(app)
      .post('/api/v1/payments/create-order')
      .send({ bookingId: holdW._id, bookingCode: holdW.bookingCode });
    const orderW = orderWRes.body.data.order;

    const rawWebhookJson = JSON.stringify({
      entity: 'event',
      event: 'payment.captured',
      payload: {
        payment: {
          entity: {
            id: 'pay_webhook_cap_01',
            order_id: orderW.orderId,
            amount: orderW.amountPaise,
            currency: 'INR',
            status: 'captured',
            method: 'card',
          },
        },
      },
    });
    const rawBuffer = Buffer.from(rawWebhookJson, 'utf8');
    const validWebhookSig = computeRazorpayWebhookHmac({
      rawBodyBuffer: rawBuffer,
      webhookSecret: MOCK_WEBHOOK_SECRET,
    });

    // Tampering even a single space in raw body invalidates HMAC!
    const tamperedRawBuffer = Buffer.from(`${rawWebhookJson} `, 'utf8');
    await expect(
      handleRazorpayWebhook({
        rawBodyBuffer: tamperedRawBuffer,
        signatureHeader: validWebhookSig,
        eventIdHeader: 'evt_tampered_01',
        webhookSecretOverride: MOCK_WEBHOOK_SECRET,
      })
    ).rejects.toMatchObject({
      statusCode: 400,
      code: 'INVALID_WEBHOOK_SIGNATURE',
    });

    // Valid raw buffer confirms booking
    const whFirst = await handleRazorpayWebhook({
      rawBodyBuffer: rawBuffer,
      signatureHeader: validWebhookSig,
      eventIdHeader: 'evt_unique_cap_01',
      webhookSecretOverride: MOCK_WEBHOOK_SECRET,
    });
    expect(whFirst.processed).toBe(true);

    const confirmedViaWh = await Booking.findById(holdW._id);
    expect(confirmedViaWh.status).toBe('confirmed');
    expect(confirmedViaWh.pricing.amountPaidPaise).toBe(4000000);

    // Duplicate delivery of the exact same webhook event is a no-op
    const whDuplicate = await handleRazorpayWebhook({
      rawBodyBuffer: rawBuffer,
      signatureHeader: validWebhookSig,
      eventIdHeader: 'evt_unique_cap_01',
      webhookSecretOverride: MOCK_WEBHOOK_SECRET,
    });
    expect(whDuplicate.duplicate).toBe(true);
    expect(whDuplicate.processed).toBe(false);

    const afterReplay = await Booking.findById(holdW._id);
    expect(afterReplay.pricing.amountPaidPaise).toBe(4000000);

    // 3. Late webhook payment.captured AFTER hold expired AND another customer booked the date
    const holdLate = await createSampleHold('2027-06-12', '2027-06-12', '6');
    const orderLateRes = await request(app)
      .post('/api/v1/payments/create-order')
      .send({ bookingId: holdLate._id, bookingCode: holdLate.bookingCode });
    const orderLate = orderLateRes.body.data.order;

    // Expire holdLate
    const past = new Date(Date.now() - 120_000);
    await Booking.updateOne(
      { _id: holdLate._id },
      { $set: { holdExpiresAt: past } }
    );
    await Availability.updateMany(
      { bookingId: holdLate._id },
      { $set: { holdExpiresAt: past } }
    );

    // Another customer books 2027-06-12 cleanly after expiry
    const newGuestHold = await createSampleHold('2027-06-12', '2027-06-12', '7');

    // Now late webhook arrives for holdLate -> must NOT double-book; flags refund_required & expired_conflict!
    const lateWhBuf = Buffer.from(
      JSON.stringify({
        entity: 'event',
        event: 'payment.captured',
        payload: {
          payment: {
            entity: {
              id: 'pay_late_conflict_01',
              order_id: orderLate.orderId,
              amount: orderLate.amountPaise,
              currency: 'INR',
              status: 'captured',
              method: 'upi',
            },
          },
        },
      }),
      'utf8'
    );
    const lateWhSig = computeRazorpayWebhookHmac({
      rawBodyBuffer: lateWhBuf,
      webhookSecret: MOCK_WEBHOOK_SECRET,
    });

    const lateOutcome = await handleRazorpayWebhook({
      rawBodyBuffer: lateWhBuf,
      signatureHeader: lateWhSig,
      eventIdHeader: 'evt_late_conflict_01',
      webhookSecretOverride: MOCK_WEBHOOK_SECRET,
    });
    expect(lateOutcome.conflictAfterExpiry).toBe(true);

    const lateBookingDoc = await Booking.findById(holdLate._id);
    expect(lateBookingDoc.status).toBe('expired_conflict');
    expect(lateBookingDoc.paymentStatus).toBe('refund_pending');

    const dateLock = await Availability.findOne({ date: '2027-06-12' });
    expect(String(dateLock.bookingId)).toBe(String(newGuestHold._id));

    // 4. Owner payment ledger & booking detail include payments without exposing gatewaySignature
    const adminPaymentsUnauth = await request(app).get('/api/v1/payments');
    expect(adminPaymentsUnauth.status).toBe(401);

    const adminPaymentsRes = await request(app)
      .get('/api/v1/payments')
      .set('Cookie', ownerCookie);
    expect(adminPaymentsRes.status).toBe(200);
    expect(adminPaymentsRes.body.data.payments.length).toBeGreaterThanOrEqual(4);
    expect(
      adminPaymentsRes.body.data.payments.every(
        (p) => p.gatewaySignature === undefined
      )
    ).toBe(true);

    const securityAudits = await AuditLog.countDocuments({
      action: {
        $in: [
          'PAYMENT_SIGNATURE_INVALID',
          'PAYMENT_AMOUNT_TAMPER_DETECTED',
          'WEBHOOK_SIGNATURE_INVALID',
          'PAYMENT_CAPTURED_AFTER_EXPIRY_CONFLICT',
        ],
      },
    });
    expect(securityAudits).toBe(4);
  });
});
