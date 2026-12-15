import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET =
  'test-only-master-production-readiness-jwt-secret-32c';

import app from '../src/app.js';
import { connectDB } from '../src/config/db.js';
import { setMailTransporterForTesting } from '../src/config/mailer.js';
import { setRazorpayClientForTesting } from '../src/config/razorpay.js';
import { computeRazorpayOrderPaymentHmac } from '../src/utils/cryptoUtils.js';
import {
  addDaysToIstDate,
  getMaxAdvanceIstDate,
  getTodayIstDate,
} from '../src/utils/dateAndMoneyUtils.js';
import {
  dispatchEmailSafely,
  scheduleNotificationTask,
  sendBookingHoldNotifications,
} from '../src/services/emailService.js';
import {
  AuditLog,
  Availability,
  Booking,
  Meeting,
  Payment,
  Setting,
  User,
} from '../src/models/index.js';

const MOCK_KEY_ID = 'rzp_test_MasterSuite01';
const MOCK_KEY_SECRET = 'mock_master_suite_secret_key_do_not_expose';

let mongoServer;
let ownerCookie;
let pricedEventId;
let unpricedEventId;
let orderCounter = 1;
const mockGatewayPayments = new Map();
let sentEmails = [];
let shouldFailSmtp = false;

function installMockSmtp() {
  setMailTransporterForTesting({
    fromEmail: 'noreply@viratpalace.test',
    async sendMail(mail) {
      if (shouldFailSmtp) {
        const err = new Error('Simulated unreachable SMTP');
        err.code = 'ECONNREFUSED';
        throw err;
      }
      sentEmails.push(mail);
      return { messageId: `<master_${sentEmails.length}@viratpalace.test>` };
    },
  });
}

function installMockRazorpay() {
  setRazorpayClientForTesting({
    publicKeyId: MOCK_KEY_ID,
    keySecret: MOCK_KEY_SECRET,
    orders: {
      async create({ amount, currency, receipt, notes }) {
        return {
          id: `order_master_${orderCounter++}`,
          entity: 'order',
          amount,
          currency,
          receipt,
          status: 'created',
          notes,
        };
      },
    },
    payments: {
      async fetch(id) {
        if (!mockGatewayPayments.has(id)) {
          throw new Error(`Payment ${id} not found`);
        }
        return mockGatewayPayments.get(id);
      },
    },
  });
}

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await connectDB(mongoServer.getUri());
  installMockSmtp();
  installMockRazorpay();

  const passwordHash = await User.hashPassword('MasterOwner#Pass2026!');
  await User.create({
    name: 'Virat Palace Master Owner',
    email: 'owner.master@viratpalace.test',
    passwordHash,
    role: 'owner',
  });

  const loginRes = await request(app).post('/api/v1/auth/login').send({
    email: 'owner.master@viratpalace.test',
    password: 'MasterOwner#Pass2026!',
  });
  expect(loginRes.status).toBe(200);
  ownerCookie = loginRes.headers['set-cookie'];

  // Configure booking rules: 10-day minimum notice, 18-month max window, 15% advance
  const settingsRes = await request(app)
    .patch('/api/v1/settings')
    .set('Cookie', ownerCookie)
    .send({
      contact: {
        email: 'owner.master@viratpalace.test',
        phone: '+91 9876543210',
        meetingTimeSlots: [
          '10:00 AM - 11:00 AM',
          '11:30 AM - 12:30 PM',
          '04:00 PM - 05:00 PM',
        ],
      },
      bookingConfig: {
        advancePaymentType: 'percentage',
        advancePercentage: 15,
        isAdvanceConfigured: true,
        taxPercentage: 0,
        bookingHoldMinutes: 15,
        minBookingNoticeDays: 10,
        maxBookingAdvanceMonths: 18,
        maxDaysPerBooking: 7,
      },
    });
  expect(settingsRes.status).toBe(200);

  const pricedEvt = await request(app)
    .post('/api/v1/events')
    .set('Cookie', ownerCookie)
    .send({
      name: 'Grand Marriage Celebration',
      slug: 'grand-marriage-celebration',
      description: 'Estate celebration with hall and lawn.',
      basePricePaise: 10000000, // ₹1,00,000 -> 15% advance = ₹15,000 (1,500,000 paise)
      isPriceConfigured: true,
    });
  expect(pricedEvt.status).toBe(201);
  pricedEventId = pricedEvt.body.data.event._id;

  const unpricedEvt = await request(app)
    .post('/api/v1/events')
    .set('Cookie', ownerCookie)
    .send({
      name: 'Private Reception Custom',
      slug: 'private-reception-custom',
      description: 'Custom quote celebration.',
      basePricePaise: null,
      isPriceConfigured: false,
    });
  expect(unpricedEvt.status).toBe(201);
  unpricedEventId = unpricedEvt.body.data.event._id;
});

beforeEach(() => {
  sentEmails = [];
  shouldFailSmtp = false;
  installMockSmtp();
  installMockRazorpay();
});

afterAll(async () => {
  setMailTransporterForTesting(null);
  setRazorpayClientForTesting(null);
  if (mongoose.connection.readyState !== 0) {
    await mongoose.connection.dropDatabase();
    await mongoose.connection.close();
  }
  if (mongoServer) {
    await mongoServer.stop();
  }
});

describe('Master Production Readiness Suite (Booking Window, Expiry, Availability, Meetings & Security)', () => {
  it('Enforces 10-day minimum notice, maximum advance window, unpriced rejection, and exposes window metadata in public settings & availability check', async () => {
    const todayIst = getTodayIstDate();
    const minBookable = addDaysToIstDate(todayIst, 10);
    const maxBookable = getMaxAdvanceIstDate(18);
    const tooSoon = addDaysToIstDate(todayIst, 5);
    const day9 = addDaysToIstDate(todayIst, 9);
    const beyondMax = addDaysToIstDate(maxBookable, 5);

    const pubSettings = await request(app).get('/api/v1/settings/public');
    expect(pubSettings.status).toBe(200);
    expect(pubSettings.body.data.settings.bookingConfig.minBookingNoticeDays).toBe(10);
    expect(pubSettings.body.data.settings.bookingConfig.minOnlineBookingDate).toBe(
      minBookable
    );
    expect(pubSettings.body.data.settings.bookingConfig.maxOnlineBookingDate).toBe(
      maxBookable
    );

    // Check availability endpoint returns window validation metadata
    const windowCheckSoon = await request(app).get(
      `/api/v1/availability/check?startDate=${tooSoon}&endDate=${tooSoon}`
    );
    expect(windowCheckSoon.status).toBe(200);
    expect(windowCheckSoon.body.data.withinBookingWindow).toBe(false);
    expect(windowCheckSoon.body.data.windowError).toContain('10 days advance notice');

    // Attempt direct API bypass for today + 5 days -> 400 MIN_BOOKING_NOTICE_NOT_MET
    const bypassSoonRes = await request(app)
      .post('/api/v1/bookings/hold')
      .send({
        eventId: pricedEventId,
        startDate: tooSoon,
        endDate: tooSoon,
        expectedGuests: 200,
        customer: {
          fullName: 'Rohan Kulkarni',
          mobile: '9876500100',
          email: 'rohan@example.com',
        },
        policyConsent: true,
      });
    expect(bypassSoonRes.status).toBe(400);
    expect(bypassSoonRes.body.error.code).toBe('MIN_BOOKING_NOTICE_NOT_MET');

    // Boundary: day 9 still rejected
    const boundaryDay9Res = await request(app)
      .post('/api/v1/bookings/hold')
      .send({
        eventId: pricedEventId,
        startDate: day9,
        endDate: minBookable,
        expectedGuests: 200,
        customer: {
          fullName: 'Rohan Kulkarni',
          mobile: '9876500100',
          email: 'rohan@example.com',
        },
        policyConsent: true,
      });
    expect(boundaryDay9Res.status).toBe(400);
    expect(boundaryDay9Res.body.error.code).toBe('MIN_BOOKING_NOTICE_NOT_MET');

    // Beyond max advance window -> 400 ADVANCE_WINDOW_EXCEEDED
    const bypassMaxRes = await request(app)
      .post('/api/v1/bookings/hold')
      .send({
        eventId: pricedEventId,
        startDate: beyondMax,
        endDate: beyondMax,
        expectedGuests: 200,
        customer: {
          fullName: 'Rohan Kulkarni',
          mobile: '9876500100',
          email: 'rohan@example.com',
        },
        policyConsent: true,
      });
    expect(bypassMaxRes.status).toBe(400);
    expect(bypassMaxRes.body.error.code).toBe('ADVANCE_WINDOW_EXCEEDED');

    // Unpriced event -> 422 PRICING_NOT_CONFIGURED
    const unpricedRes = await request(app)
      .post('/api/v1/bookings/hold')
      .send({
        eventId: unpricedEventId,
        startDate: minBookable,
        endDate: minBookable,
        expectedGuests: 150,
        customer: {
          fullName: 'Rohan Kulkarni',
          mobile: '9876500100',
          email: 'rohan@example.com',
        },
        policyConsent: true,
      });
    expect(unpricedRes.status).toBe(422);
    expect(unpricedRes.body.error.code).toBe('PRICING_NOT_CONFIGURED');

    // Exact day 10 succeeds and calculates authoritative 15% advance (₹15,000 = 1,500,000 paise)
    const day10Valid = await request(app)
      .post('/api/v1/bookings/hold')
      .send({
        eventId: pricedEventId,
        startDate: minBookable,
        endDate: minBookable,
        expectedGuests: 250,
        customer: {
          fullName: 'Rohan Kulkarni',
          mobile: '9876500100',
          email: 'rohan@example.com',
        },
        policyConsent: true,
      });
    expect(day10Valid.status).toBe(201);
    expect(day10Valid.body.data.booking.bookingCode).toMatch(/^VP-\d{4}-[A-Z0-9]{6}$/);
    expect(day10Valid.body.data.booking.pricing.advanceAmountPaise).toBe(1500000);
  });

  it('Enforces lazy DB hold expiry, blocks /payments/verify on expired holds, restores availability, and never expires confirmed bookings', async () => {
    const todayIst = getTodayIstDate();
    const dConfirmed = addDaysToIstDate(todayIst, 20);
    const dExpiring = addDaysToIstDate(todayIst, 25);

    // 1. Create hold A & confirm payment immediately
    const holdA = await request(app)
      .post('/api/v1/bookings/hold')
      .send({
        eventId: pricedEventId,
        startDate: dConfirmed,
        endDate: dConfirmed,
        expectedGuests: 300,
        customer: {
          fullName: 'Aditi Sharma',
          mobile: '9811111111',
          email: 'aditi@example.com',
        },
        policyConsent: true,
      });
    expect(holdA.status).toBe(201);
    const bookingA = holdA.body.data.booking;

    const ordA = await request(app)
      .post('/api/v1/payments/create-order')
      .send({ bookingId: bookingA._id, bookingCode: bookingA.bookingCode });
    expect(ordA.status).toBe(201);
    const orderIdA = ordA.body.data.order.orderId;
    const payIdA = 'pay_master_confirmed_01';
    mockGatewayPayments.set(payIdA, {
      id: payIdA,
      order_id: orderIdA,
      amount: ordA.body.data.order.amountPaise,
      currency: 'INR',
      status: 'captured',
      method: 'upi',
    });
    const sigA = computeRazorpayOrderPaymentHmac({
      orderId: orderIdA,
      paymentId: payIdA,
      keySecret: MOCK_KEY_SECRET,
    });
    const verA = await request(app).post('/api/v1/payments/verify').send({
      bookingId: bookingA._id,
      bookingCode: bookingA.bookingCode,
      razorpay_order_id: orderIdA,
      razorpay_payment_id: payIdA,
      razorpay_signature: sigA,
    });
    expect(verA.status).toBe(200);
    expect(verA.body.data.booking.status).toBe('confirmed');

    // 2. Create hold B, generate order, then simulate Render Free sleep & clock expiry in UTC
    const holdB = await request(app)
      .post('/api/v1/bookings/hold')
      .send({
        eventId: pricedEventId,
        startDate: dExpiring,
        endDate: dExpiring,
        expectedGuests: 220,
        customer: {
          fullName: 'Karan Malhotra',
          mobile: '9822222222',
          email: 'karan@example.com',
        },
        policyConsent: true,
      });
    expect(holdB.status).toBe(201);
    const bookingB = holdB.body.data.booking;

    const ordB = await request(app)
      .post('/api/v1/payments/create-order')
      .send({ bookingId: bookingB._id, bookingCode: bookingB.bookingCode });
    expect(ordB.status).toBe(201);
    const orderIdB = ordB.body.data.order.orderId;

    // Advance expiry to past UTC timestamp directly in DB (simulating process restart/sleep)
    const expiredUtc = new Date(Date.now() - 120_000);
    await Booking.updateOne(
      { _id: bookingB._id },
      { $set: { holdExpiresAt: expiredUtc } }
    );
    await Availability.updateMany(
      { bookingId: bookingB._id },
      { $set: { holdExpiresAt: expiredUtc } }
    );

    // Interactive /payments/verify on expired hold where gateway actually CAPTURED payment MUST flag refund_required without confirming
    const latePayIdB = 'pay_master_expired_02';
    mockGatewayPayments.set(latePayIdB, {
      id: latePayIdB,
      order_id: orderIdB,
      amount: ordB.body.data.order.amountPaise,
      currency: 'INR',
      status: 'captured',
      method: 'upi',
    });
    const sigB = computeRazorpayOrderPaymentHmac({
      orderId: orderIdB,
      paymentId: latePayIdB,
      keySecret: MOCK_KEY_SECRET,
    });
    const expiredVerifyRes = await request(app)
      .post('/api/v1/payments/verify')
      .send({
        bookingId: bookingB._id,
        bookingCode: bookingB.bookingCode,
        razorpay_order_id: orderIdB,
        razorpay_payment_id: latePayIdB,
        razorpay_signature: sigB,
      });
    expect(expiredVerifyRes.status).toBe(409);
    expect(expiredVerifyRes.body.error.code).toBe('HOLD_EXPIRED_REFUND_REQUIRED');

    const refundFlaggedBooking = await Booking.findById(bookingB._id);
    const refundFlaggedPayment = await Payment.findOne({
      bookingId: bookingB._id,
      gatewayOrderId: orderIdB,
    });
    expect(refundFlaggedBooking.status).toBe('expired_conflict');
    expect(refundFlaggedBooking.paymentStatus).toBe('refund_pending');
    expect(refundFlaggedPayment.status).toBe('refund_required');
    expect(refundFlaggedPayment.gatewayPaymentId).toBe(latePayIdB);

    // Repeating the same late verify call is idempotent and does not duplicate audit logs
    const repeatLateVerify = await request(app)
      .post('/api/v1/payments/verify')
      .send({
        bookingId: bookingB._id,
        bookingCode: bookingB.bookingCode,
        razorpay_order_id: orderIdB,
        razorpay_payment_id: latePayIdB,
        razorpay_signature: sigB,
      });
    expect(repeatLateVerify.status).toBe(409);
    expect(repeatLateVerify.body.error.code).toBe('HOLD_EXPIRED_REFUND_REQUIRED');
    const expiryAuditCount = await AuditLog.countDocuments({
      action: 'PAYMENT_CAPTURED_AFTER_HOLD_EXPIRY',
      entityId: String(bookingB._id),
    });
    expect(expiryAuditCount).toBe(1);

    // Public booking status returns confirmedAtIst for A and expired_conflict for B while keeping PII redacted
    const statusA = await request(app).get(
      `/api/v1/bookings/status/${bookingA.bookingCode}`
    );
    expect(statusA.status).toBe(200);
    expect(statusA.body.data.booking.status).toBe('confirmed');
    expect(statusA.body.data.booking.confirmedAtIst).toContain('IST');
    expect(statusA.body.data.booking.customer).toBeUndefined();

    const statusB = await request(app).get(
      `/api/v1/bookings/status/${bookingB.bookingCode}`
    );
    expect(statusB.status).toBe(200);
    expect(statusB.body.data.booking.status).toBe('expired_conflict');

    // Hold D: expired before verify with INVALID signature, FAILED gateway status, or PENDING gateway status
    const dExpiredNonCaptured = addDaysToIstDate(todayIst, 28);
    const holdD = await request(app)
      .post('/api/v1/bookings/hold')
      .send({
        eventId: pricedEventId,
        startDate: dExpiredNonCaptured,
        endDate: dExpiredNonCaptured,
        expectedGuests: 210,
        customer: {
          fullName: 'Varun Nair',
          mobile: '9822222223',
          email: 'varun@example.com',
        },
        policyConsent: true,
      });
    expect(holdD.status).toBe(201);
    const bookingD = holdD.body.data.booking;
    const ordD = await request(app)
      .post('/api/v1/payments/create-order')
      .send({ bookingId: bookingD._id, bookingCode: bookingD.bookingCode });
    const orderIdD = ordD.body.data.order.orderId;

    await Booking.updateOne(
      { _id: bookingD._id },
      { $set: { holdExpiresAt: expiredUtc } }
    );
    await Availability.updateMany(
      { bookingId: bookingD._id },
      { $set: { holdExpiresAt: expiredUtc } }
    );

    // Invalid signature after expiry -> 400 INVALID_PAYMENT_SIGNATURE, no refund_required
    const badSigAfterExpiry = await request(app)
      .post('/api/v1/payments/verify')
      .send({
        bookingId: bookingD._id,
        bookingCode: bookingD.bookingCode,
        razorpay_order_id: orderIdD,
        razorpay_payment_id: 'pay_forged_expired_01',
        razorpay_signature: '0'.repeat(64),
      });
    expect(badSigAfterExpiry.status).toBe(400);
    expect(badSigAfterExpiry.body.error.code).toBe('INVALID_PAYMENT_SIGNATURE');

    // Failed payment at gateway after expiry -> 409 BOOKING_HOLD_EXPIRED, NOT refund_required
    const payFailedExpired = 'pay_failed_expired_01';
    mockGatewayPayments.set(payFailedExpired, {
      id: payFailedExpired,
      order_id: orderIdD,
      amount: ordD.body.data.order.amountPaise,
      currency: 'INR',
      status: 'failed',
      method: 'upi',
    });
    const failedVerify = await request(app)
      .post('/api/v1/payments/verify')
      .send({
        bookingId: bookingD._id,
        bookingCode: bookingD.bookingCode,
        razorpay_order_id: orderIdD,
        razorpay_payment_id: payFailedExpired,
        razorpay_signature: computeRazorpayOrderPaymentHmac({
          orderId: orderIdD,
          paymentId: payFailedExpired,
          keySecret: MOCK_KEY_SECRET,
        }),
      });
    expect(failedVerify.status).toBe(409);
    expect(failedVerify.body.error.code).toBe('BOOKING_HOLD_EXPIRED');

    // Pending ('created') payment at gateway after expiry -> 409 BOOKING_HOLD_EXPIRED
    const payPendingExpired = 'pay_pending_expired_01';
    mockGatewayPayments.set(payPendingExpired, {
      id: payPendingExpired,
      order_id: orderIdD,
      amount: ordD.body.data.order.amountPaise,
      currency: 'INR',
      status: 'created',
      method: 'netbanking',
    });
    const pendingVerify = await request(app)
      .post('/api/v1/payments/verify')
      .send({
        bookingId: bookingD._id,
        bookingCode: bookingD.bookingCode,
        razorpay_order_id: orderIdD,
        razorpay_payment_id: payPendingExpired,
        razorpay_signature: computeRazorpayOrderPaymentHmac({
          orderId: orderIdD,
          paymentId: payPendingExpired,
          keySecret: MOCK_KEY_SECRET,
        }),
      });
    expect(pendingVerify.status).toBe(409);
    expect(pendingVerify.body.error.code).toBe('BOOKING_HOLD_EXPIRED');
    const docD = await Booking.findById(bookingD._id);
    expect(docD.status).toBe('expired');
    const payDocD = await Payment.findOne({ bookingId: bookingD._id });
    expect(payDocD.status).not.toBe('refund_required');

    const adminList = await request(app)
      .get('/api/v1/bookings')
      .set('Cookie', ownerCookie);
    expect(adminList.status).toBe(200);
    const docA = adminList.body.data.bookings.find(
      (b) => b.bookingCode === bookingA.bookingCode
    );
    const docB = adminList.body.data.bookings.find(
      (b) => b.bookingCode === bookingB.bookingCode
    );
    expect(docA.status).toBe('confirmed');
    expect(docB.status).toBe('expired_conflict');

    // Released dates dExpiring & dExpiredNonCaptured are back to available, while dConfirmed stays booked
    const checkReleased = await request(app).get(
      `/api/v1/availability/check?startDate=${dExpiring}&endDate=${dExpiring}`
    );
    expect(checkReleased.body.data.available).toBe(true);

    const checkReleasedD = await request(app).get(
      `/api/v1/availability/check?startDate=${dExpiredNonCaptured}&endDate=${dExpiredNonCaptured}`
    );
    expect(checkReleasedD.body.data.available).toBe(true);

    const checkConfirmed = await request(app).get(
      `/api/v1/availability/check?startDate=${dConfirmed}&endDate=${dConfirmed}`
    );
    expect(checkConfirmed.body.data.available).toBe(false);
    expect(checkConfirmed.body.data.unavailableDates[0].status).toBe('booked');
  });

  it('Rejects unavailable middle dates inside multi-day ranges, restores unblocked dates, and prevents concurrent double booking', async () => {
    const todayIst = getTodayIstDate();
    const rStart = addDaysToIstDate(todayIst, 40);
    const rBlocked = addDaysToIstDate(todayIst, 41);
    const rEnd = addDaysToIstDate(todayIst, 42);
    const raceDate = addDaysToIstDate(todayIst, 48);

    // Owner blocks middle date rBlocked
    const blkRes = await request(app)
      .post('/api/v1/availability/block')
      .set('Cookie', ownerCookie)
      .send({ dates: [rBlocked], reason: 'Family ceremony maintenance' });
    expect(blkRes.status).toBe(200);

    // Availability check over [rStart, rEnd] flags rBlocked
    const spanCheck = await request(app).get(
      `/api/v1/availability/check?startDate=${rStart}&endDate=${rEnd}`
    );
    expect(spanCheck.status).toBe(200);
    expect(spanCheck.body.data.available).toBe(false);
    expect(spanCheck.body.data.unavailableDates).toEqual([
      { date: rBlocked, status: 'blocked' },
    ]);

    // Backend hold over [rStart, rEnd] rejects with 409 DATE_CONFLICT citing rBlocked
    const spanHold = await request(app)
      .post('/api/v1/bookings/hold')
      .send({
        eventId: pricedEventId,
        startDate: rStart,
        endDate: rEnd,
        expectedGuests: 200,
        customer: {
          fullName: 'Meera Joshi',
          mobile: '9833333333',
          email: 'meera@example.com',
        },
        policyConsent: true,
      });
    expect(spanHold.status).toBe(409);
    expect(spanHold.body.error.code).toBe('DATE_CONFLICT');
    expect(spanHold.body.error.details[0].field).toBe(rBlocked);

    // Unblock restores availability
    const unblkRes = await request(app)
      .post('/api/v1/availability/unblock')
      .set('Cookie', ownerCookie)
      .send({ dates: [rBlocked] });
    expect(unblkRes.status).toBe(200);

    const afterUnblock = await request(app).get(
      `/api/v1/availability/check?startDate=${rStart}&endDate=${rEnd}`
    );
    expect(afterUnblock.body.data.available).toBe(true);

    // Concurrent booking race on raceDate: exactly 1 succeeds (201) and 1 fails (409 DATE_CONFLICT)
    const [res1, res2] = await Promise.all([
      request(app)
        .post('/api/v1/bookings/hold')
        .send({
          eventId: pricedEventId,
          startDate: raceDate,
          endDate: raceDate,
          expectedGuests: 180,
          customer: {
            fullName: 'Race Guest One',
            mobile: '9844444441',
            email: 'race1@example.com',
          },
          policyConsent: true,
        }),
      request(app)
        .post('/api/v1/bookings/hold')
        .send({
          eventId: pricedEventId,
          startDate: raceDate,
          endDate: raceDate,
          expectedGuests: 180,
          customer: {
            fullName: 'Race Guest Two',
            mobile: '9844444442',
            email: 'race2@example.com',
          },
          policyConsent: true,
        }),
    ]);

    const statuses = [res1.status, res2.status].sort((a, b) => a - b);
    expect(statuses).toEqual([201, 409]);
  });

  it('Persists meeting time slots across reloads, blocks unauthorized admin mutations, validates meetings, handles approval/rejection, and sends async notifications without blocking', async () => {
    const visitDate = addDaysToIstDate(getTodayIstDate(), 12);
    const updatedSlots = ['09:30 AM - 10:30 AM', '03:00 PM - 04:00 PM'];

    // Unauthorized PATCH /settings & GET /meetings blocked (401)
    const unauthSettings = await request(app)
      .patch('/api/v1/settings')
      .send({ contact: { meetingTimeSlots: updatedSlots } });
    expect(unauthSettings.status).toBe(401);

    const unauthMeetings = await request(app).get('/api/v1/meetings');
    expect(unauthMeetings.status).toBe(401);

    // Owner updates meeting slots in DB
    const patchRes = await request(app)
      .patch('/api/v1/settings')
      .set('Cookie', ownerCookie)
      .send({
        contact: {
          phone: '+91 9876543210',
          email: 'owner.master@viratpalace.test',
          meetingTimeSlots: updatedSlots,
        },
      });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.data.settings.contact.meetingTimeSlots).toEqual(updatedSlots);

    // Simulating page reload: fresh GET /settings (owner) and GET /meetings/available-slots both return saved slots
    const reloadAdmin = await request(app)
      .get('/api/v1/settings')
      .set('Cookie', ownerCookie);
    expect(reloadAdmin.status).toBe(200);
    expect(reloadAdmin.body.data.settings.contact.meetingTimeSlots).toEqual(
      updatedSlots
    );

    const reloadSlots = await request(app).get(
      `/api/v1/meetings/available-slots?date=${visitDate}`
    );
    expect(reloadSlots.status).toBe(200);
    expect(reloadSlots.body.data.isConfigured).toBe(true);
    expect(reloadSlots.body.data.slots.map((s) => s.slot)).toEqual(updatedSlots);

    // Invalid customer details rejected (400 VALIDATION_ERROR)
    const invalidMtg = await request(app).post('/api/v1/meetings').send({
      customerName: 'A',
      phone: '123',
      email: 'not-an-email',
      purpose: 'Venue Tour',
      preferredDate: visitDate,
      preferredTimeSlot: updatedSlots[0],
    });
    expect(invalidMtg.status).toBe(400);
    expect(invalidMtg.body.error.code).toBe('VALIDATION_ERROR');

    // Valid submission even when SMTP fails completes promptly with 201 and generates MTG-... reference
    shouldFailSmtp = true;
    const validMtg1 = await request(app).post('/api/v1/meetings').send({
      customerName: 'Neha Agarwal',
      phone: '9855555555',
      email: 'neha@example.com',
      purpose: 'Venue Tour',
      preferredDate: visitDate,
      preferredTimeSlot: updatedSlots[0],
      message: 'Looking at banquet hall and rooms.',
    });
    expect(validMtg1.status).toBe(201);
    const mtg1 = validMtg1.body.data.meeting;
    expect(mtg1.meetingCode).toMatch(/^MTG-\d{4}-[A-Z0-9]{6}$/);
    expect(mtg1.status).toBe('pending');

    // Duplicate same-visitor request blocked
    const dupMtg = await request(app).post('/api/v1/meetings').send({
      customerName: 'Neha Agarwal',
      phone: '9855555555',
      email: 'neha@example.com',
      purpose: 'Venue Tour',
      preferredDate: visitDate,
      preferredTimeSlot: updatedSlots[0],
    });
    expect(dupMtg.status).toBe(409);
    expect(dupMtg.body.error.code).toBe('DUPLICATE_MEETING_REQUEST');

    // Second customer submits meeting on slot #2
    const validMtg2 = await request(app).post('/api/v1/meetings').send({
      customerName: 'Prateek Jain',
      phone: '9866666666',
      email: 'prateek@example.com',
      purpose: 'Booking Discussion',
      preferredDate: visitDate,
      preferredTimeSlot: updatedSlots[1],
    });
    expect(validMtg2.status).toBe(201);
    const mtg2 = validMtg2.body.data.meeting;

    // Unauthorized status change rejected
    const unauthStatus = await request(app)
      .patch(`/api/v1/meetings/${mtg1._id}/status`)
      .send({ status: 'approved' });
    expect(unauthStatus.status).toBe(401);

    // Owner approves meeting 1 -> persists after reload
    const approveRes = await request(app)
      .patch(`/api/v1/meetings/${mtg1._id}/status`)
      .set('Cookie', ownerCookie)
      .send({
        status: 'approved',
        scheduledDate: visitDate,
        scheduledTimeSlot: updatedSlots[0],
      });
    expect(approveRes.status).toBe(200);
    expect(approveRes.body.data.meeting.status).toBe('approved');

    // Another visitor cannot book occupied approved slot #1 (409 MEETING_SLOT_CONFLICT)
    const conflictMtg = await request(app).post('/api/v1/meetings').send({
      customerName: 'Third Visitor',
      phone: '9877777777',
      email: 'third@example.com',
      purpose: 'Venue Tour',
      preferredDate: visitDate,
      preferredTimeSlot: updatedSlots[0],
    });
    expect(conflictMtg.status).toBe(409);
    expect(conflictMtg.body.error.code).toBe('MEETING_SLOT_CONFLICT');

    // Owner rejects meeting 2 (even with failing SMTP, completes immediately and persists) -> slot #2 opens back up
    const rejectRes = await request(app)
      .patch(`/api/v1/meetings/${mtg2._id}/status`)
      .set('Cookie', ownerCookie)
      .send({
        status: 'rejected',
        rejectionReason: 'Owner unavailable during afternoon window.',
      });
    expect(rejectRes.status).toBe(200);
    expect(rejectRes.body.data.meeting.status).toBe('rejected');

    const reloadedList = await request(app)
      .get('/api/v1/meetings')
      .set('Cookie', ownerCookie);
    expect(reloadedList.status).toBe(200);
    const persisted1 = reloadedList.body.data.meetings.find(
      (m) => m._id === mtg1._id
    );
    const persisted2 = reloadedList.body.data.meetings.find(
      (m) => m._id === mtg2._id
    );
    expect(persisted1.status).toBe('approved');
    expect(persisted2.status).toBe('rejected');

    const slotsAfterActions = await request(app).get(
      `/api/v1/meetings/available-slots?date=${visitDate}`
    );
    const slot1 = slotsAfterActions.body.data.slots.find(
      (s) => s.slot === updatedSlots[0]
    );
    const slot2 = slotsAfterActions.body.data.slots.find(
      (s) => s.slot === updatedSlots[1]
    );
    expect(slot1.available).toBe(false);
    expect(slot2.available).toBe(true);

    // Non-blocking runtime scheduler check: in simulated non-test mode, scheduleNotificationTask returns immediately without waiting for slow promise!
    const origNodeEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    try {
      const startMs = Date.now();
      let resolvedBg = false;
      await scheduleNotificationTask(async () => {
        await new Promise((r) => setTimeout(r, 150));
        resolvedBg = true;
      });
      const elapsedMs = Date.now() - startMs;
      expect(elapsedMs).toBeLessThan(100);
      expect(resolvedBg).toBe(false);
    } finally {
      process.env.NODE_ENV = origNodeEnv;
    }

    // dispatchEmailSafely handles SMTP failure cleanly without throwing and writes observable AuditLog
    const safeMailRes = await dispatchEmailSafely({
      to: 'test@example.com',
      subject: 'Test',
      html: '<p>Test</p>',
      text: 'Test',
      notificationType: 'unit_check',
      entityCode: 'UNIT-01',
    });
    expect(safeMailRes.sent).toBe(false);
    expect(safeMailRes.reason).toBe('smtp_delivery_failed');

    const failedMailAudit = await AuditLog.findOne({
      action: 'EMAIL_NOTIFICATION_FAILED',
      'metadata.entityCode': 'UNIT-01',
    }).lean();
    expect(failedMailAudit).toBeTruthy();

    // Hung SMTP transporter triggers deterministic timeout without hanging
    setMailTransporterForTesting({
      fromEmail: 'noreply@viratpalace.test',
      sendMail() {
        return new Promise(() => {});
      },
    });
    const timeoutRes = await dispatchEmailSafely({
      to: 'timeout@example.com',
      subject: 'Timeout Check',
      html: '<p>Timeout</p>',
      text: 'Timeout',
      notificationType: 'timeout_check',
      entityCode: 'UNIT-TMO',
      timeoutMs: 30,
    });
    expect(timeoutRes.sent).toBe(false);
    expect(timeoutRes.reason).toBe('smtp_timeout');
    installMockSmtp();
  });

  it('Enforces atomic pending/rescheduled meeting slot concurrency, safe settings URL validation, leap dates, and safe email retries', async () => {
    const todayIst = getTodayIstDate();
    const raceVisitDate = addDaysToIstDate(todayIst, 15);
    const raceSlot = '09:30 AM - 10:30 AM';

    // Leap-day math verification on backend IST utils
    expect(addDaysToIstDate('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDaysToIstDate('2027-02-28', 1)).toBe('2027-03-01');

    // Reject unsafe URL protocols and malformed URLs in Website Settings
    for (const badUrl of [
      'javascript:alert(1)',
      'data:text/html,<script>1</script>',
      'ftp://viratpalace.in/map',
      'not-a-valid-url',
    ]) {
      const badSettings = await request(app)
        .patch('/api/v1/settings')
        .set('Cookie', ownerCookie)
        .send({
          socialLinks: { instagram: badUrl },
        });
      expect(badSettings.status).toBe(400);
      expect(badSettings.body.error.code).toBe('VALIDATION_ERROR');
    }

    const goodUrlSettings = await request(app)
      .patch('/api/v1/settings')
      .set('Cookie', ownerCookie)
      .send({
        socialLinks: { instagram: 'https://instagram.com/viratpalace' },
        address: { googleMapsLink: null },
      });
    expect(goodUrlSettings.status).toBe(200);

    // 1. Two DIFFERENT customers racing simultaneously for the same pending slot -> [201, 409]
    const [raceMtg1, raceMtg2] = await Promise.all([
      request(app).post('/api/v1/meetings').send({
        customerName: 'Customer Alpha',
        phone: '9890000001',
        email: 'alpha@example.com',
        purpose: 'Venue Tour',
        preferredDate: raceVisitDate,
        preferredTimeSlot: raceSlot,
      }),
      request(app).post('/api/v1/meetings').send({
        customerName: 'Customer Beta',
        phone: '9890000002',
        email: 'beta@example.com',
        purpose: 'Venue Tour',
        preferredDate: raceVisitDate,
        preferredTimeSlot: raceSlot,
      }),
    ]);
    const raceStatuses = [raceMtg1.status, raceMtg2.status].sort((a, b) => a - b);
    expect(raceStatuses).toEqual([201, 409]);
    const winnerMtg =
      raceMtg1.status === 201 ? raceMtg1.body.data.meeting : raceMtg2.body.data.meeting;
    const loserRes = raceMtg1.status === 409 ? raceMtg1 : raceMtg2;
    expect(loserRes.body.error.code).toBe('MEETING_SLOT_CONFLICT');

    // 2. Concurrent owner reschedule/approve race targeting the exact same free slot
    const otherDateA = addDaysToIstDate(todayIst, 16);
    const otherDateB = addDaysToIstDate(todayIst, 17);
    const targetRescheduleDate = addDaysToIstDate(todayIst, 18);

    const mA = await request(app).post('/api/v1/meetings').send({
      customerName: 'Race Owner One',
      phone: '9890000003',
      email: 'owner1@example.com',
      purpose: 'Booking Discussion',
      preferredDate: otherDateA,
      preferredTimeSlot: raceSlot,
    });
    const mB = await request(app).post('/api/v1/meetings').send({
      customerName: 'Race Owner Two',
      phone: '9890000004',
      email: 'owner2@example.com',
      purpose: 'Booking Discussion',
      preferredDate: otherDateB,
      preferredTimeSlot: raceSlot,
    });
    expect(mA.status).toBe(201);
    expect(mB.status).toBe(201);

    const [reschedA, reschedB] = await Promise.all([
      request(app)
        .patch(`/api/v1/meetings/${mA.body.data.meeting._id}/status`)
        .set('Cookie', ownerCookie)
        .send({
          status: 'rescheduled',
          scheduledDate: targetRescheduleDate,
          scheduledTimeSlot: raceSlot,
        }),
      request(app)
        .patch(`/api/v1/meetings/${mB.body.data.meeting._id}/status`)
        .set('Cookie', ownerCookie)
        .send({
          status: 'rescheduled',
          scheduledDate: targetRescheduleDate,
          scheduledTimeSlot: raceSlot,
        }),
    ]);
    expect([reschedA.status, reschedB.status].sort((a, b) => a - b)).toEqual([
      200, 409,
    ]);

    // Rejecting pending winnerMtg releases its atomic slot lock so a new visitor can request it
    const rejWinner = await request(app)
      .patch(`/api/v1/meetings/${winnerMtg._id}/status`)
      .set('Cookie', ownerCookie)
      .send({ status: 'rejected', rejectionReason: 'Rescheduled internal block' });
    expect(rejWinner.status).toBe(200);

    const rebookAfterReject = await request(app).post('/api/v1/meetings').send({
      customerName: 'Customer Gamma',
      phone: '9890000005',
      email: 'gamma@example.com',
      purpose: 'Venue Tour',
      preferredDate: raceVisitDate,
      preferredTimeSlot: raceSlot,
    });
    expect(rebookAfterReject.status).toBe(201);

    // 3. Partial SMTP failure: owner email succeeds, customer fails -> safe retry re-sends ONLY customer without duplicating owner!
    sentEmails = [];
    const safeHoldDate = addDaysToIstDate(todayIst, 60);
    setMailTransporterForTesting({
      fromEmail: 'noreply@viratpalace.test',
      async sendMail(mail) {
        if (mail.to === 'retry.customer@example.com') {
          throw new Error('Temporary customer MX failure');
        }
        sentEmails.push(mail);
        return { messageId: `<ok_${sentEmails.length}@viratpalace.test>` };
      },
    });

    const holdRetryRes = await request(app)
      .post('/api/v1/bookings/hold')
      .send({
        eventId: pricedEventId,
        startDate: safeHoldDate,
        endDate: safeHoldDate,
        expectedGuests: 200,
        customer: {
          fullName: 'Retry Guest',
          mobile: '9890000006',
          email: 'retry.customer@example.com',
        },
        policyConsent: true,
      });
    expect(holdRetryRes.status).toBe(201);
    expect(sentEmails.map((m) => m.to)).toEqual(['owner.master@viratpalace.test']);

    // Recover SMTP and replay notification orchestrator -> sends customer only, owner skipped via dedup!
    sentEmails = [];
    installMockSmtp();
    await sendBookingHoldNotifications(holdRetryRes.body.data.booking);
    expect(sentEmails.map((m) => m.to)).toEqual(['retry.customer@example.com']);
  });
});
