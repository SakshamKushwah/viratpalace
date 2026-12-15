import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET =
  'test-only-phase6-booking-jwt-secret-minimum-32-chars';

import app from '../src/app.js';
import { connectDB } from '../src/config/db.js';
import {
  AuditLog,
  Availability,
  Booking,
  Setting,
  User,
} from '../src/models/index.js';

let mongoServer;
let ownerCookie;
let unpricedEventId;
let pricedEventId;
let perUnitAmenityId;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await connectDB(mongoServer.getUri());

  const passwordHash = await User.hashPassword('Phase6Owner#Pass2026!');
  await User.create({
    name: 'Virat Palace Owner',
    email: 'owner.phase6@viratpalace.test',
    passwordHash,
    role: 'owner',
  });

  const loginRes = await request(app).post('/api/v1/auth/login').send({
    email: 'owner.phase6@viratpalace.test',
    password: 'Phase6Owner#Pass2026!',
  });
  ownerCookie = loginRes.headers['set-cookie'];

  // Configure venue booking rules (25% advance, 15 min hold, max 5 days online, max 18 months ahead)
  await request(app)
    .patch('/api/v1/settings')
    .set('Cookie', ownerCookie)
    .send({
      bookingConfig: {
        advancePaymentType: 'percentage',
        advancePercentage: 25,
        isAdvanceConfigured: true,
        taxPercentage: 0,
        bookingHoldMinutes: 15,
        maxBookingAdvanceMonths: 18,
        maxDaysPerBooking: 5,
      },
    });

  // 1. Create an unpriced event category
  const unpricedRes = await request(app)
    .post('/api/v1/events')
    .set('Cookie', ownerCookie)
    .send({
      name: 'Corporate Events',
      slug: 'corporate-events',
      description: 'Formal conferences and institutional dinners.',
      basePricePaise: null,
      isPriceConfigured: false,
    });
  unpricedEventId = unpricedRes.body.data.event._id;

  // 2. Create a priced event category (₹1,20,000/day = 12,000,000 paise)
  const pricedRes = await request(app)
    .post('/api/v1/events')
    .set('Cookie', ownerCookie)
    .send({
      name: 'Marriage',
      slug: 'marriage',
      description: 'Full estate wedding celebration.',
      basePricePaise: 12000000,
      isPriceConfigured: true,
      defaultCapacity: 500,
    });
  pricedEventId = pricedRes.body.data.event._id;

  // 3. Weekend surcharge (+10% on Saturday=6 and Sunday=0)
  await request(app)
    .post('/api/v1/pricing/rules')
    .set('Cookie', ownerCookie)
    .send({
      name: 'Weekend Celebration Surcharge',
      ruleType: 'weekday_weekend',
      eventIds: [pricedEventId],
      adjustmentType: 'percentage_increase',
      value: 10,
      daysOfWeek: [0, 6],
      priority: 10,
    });

  // 4. Multi-day discount (-₹10,000 = 1,000,000 paise for >= 2 days)
  await request(app)
    .post('/api/v1/pricing/rules')
    .set('Cookie', ownerCookie)
    .send({
      name: 'Multi-Day Wedding Package Discount',
      ruleType: 'discount',
      eventIds: [pricedEventId],
      adjustmentType: 'fixed_decrease',
      value: 1000000,
      minDays: 2,
      priority: 5,
    });

  // 5. Selectable per-unit facility (₹2,000/room = 200,000 paise, stock = 8)
  const amenityRes = await request(app)
    .post('/api/v1/amenities')
    .set('Cookie', ownerCookie)
    .send({
      name: 'Extra AC Family Rooms',
      slug: 'extra-ac-family-rooms',
      category: 'Rooms',
      description: 'Private AC guest rooms.',
      quantity: 8,
      unitLabel: 'rooms',
      chargeType: 'per_unit',
      additionalChargePaise: 200000,
      isChargeConfigured: true,
      isSelectableInBooking: true,
    });
  perUnitAmenityId = amenityRes.body.data.amenity._id;
});

afterAll(async () => {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.connection.dropDatabase();
    await mongoose.connection.close();
  }
  if (mongoServer) {
    await mongoServer.stop();
  }
});

describe('Phase 6 Customer Booking System, Concurrency & Owner Workflow', () => {
  it('Rejects booking hold when event pricing is not configured by owner (never invents prices)', async () => {
    const res = await request(app)
      .post('/api/v1/bookings/hold')
      .send({
        eventId: unpricedEventId,
        startDate: '2027-02-15',
        endDate: '2027-02-15',
        expectedGuests: 150,
        customer: {
          fullName: 'Vikram Rathore',
          mobile: '9876543210',
          email: 'vikram@example.com',
        },
        policyConsent: true,
      });

    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('PRICING_NOT_CONFIGURED');
    expect(await Booking.countDocuments()).toBe(0);
    expect(await Availability.countDocuments()).toBe(0);
  });

  it('Enforces past-date, advance-window, max-days, amenity stock, and policy consent validations', async () => {
    // Past date
    const pastRes = await request(app)
      .post('/api/v1/bookings/hold')
      .send({
        eventId: pricedEventId,
        startDate: '2023-01-10',
        endDate: '2023-01-10',
        expectedGuests: 200,
        customer: {
          fullName: 'Ananya Verma',
          mobile: '9876543211',
          email: 'ananya@example.com',
        },
        policyConsent: true,
      });
    expect(pastRes.status).toBe(400);
    expect(pastRes.body.error.code).toBe('PAST_DATE_NOT_ALLOWED');

    // Beyond 18-month advance window
    const farFutureRes = await request(app)
      .post('/api/v1/bookings/hold')
      .send({
        eventId: pricedEventId,
        startDate: '2030-01-10',
        endDate: '2030-01-10',
        expectedGuests: 200,
        customer: {
          fullName: 'Ananya Verma',
          mobile: '9876543211',
          email: 'ananya@example.com',
        },
        policyConsent: true,
      });
    expect(farFutureRes.status).toBe(400);
    expect(farFutureRes.body.error.code).toBe('ADVANCE_WINDOW_EXCEEDED');

    // Exceeds maxDaysPerBooking (5 days)
    const tooManyDaysRes = await request(app)
      .post('/api/v1/bookings/hold')
      .send({
        eventId: pricedEventId,
        startDate: '2027-03-01',
        endDate: '2027-03-07',
        expectedGuests: 200,
        customer: {
          fullName: 'Ananya Verma',
          mobile: '9876543211',
          email: 'ananya@example.com',
        },
        policyConsent: true,
      });
    expect(tooManyDaysRes.status).toBe(400);
    expect(tooManyDaysRes.body.error.code).toBe('MAX_DAYS_EXCEEDED');

    // Exceeds amenity stock (8 rooms)
    const stockRes = await request(app)
      .post('/api/v1/bookings/hold')
      .send({
        eventId: pricedEventId,
        startDate: '2027-03-01',
        endDate: '2027-03-01',
        expectedGuests: 200,
        selectedAmenities: [{ amenityId: perUnitAmenityId, quantity: 12 }],
        customer: {
          fullName: 'Ananya Verma',
          mobile: '9876543211',
          email: 'ananya@example.com',
        },
        policyConsent: true,
      });
    expect(stockRes.status).toBe(400);
    expect(stockRes.body.error.code).toBe('AMENITY_QUANTITY_EXCEEDED');

    // Missing policyConsent
    const consentRes = await request(app)
      .post('/api/v1/bookings/hold')
      .send({
        eventId: pricedEventId,
        startDate: '2027-03-01',
        endDate: '2027-03-01',
        expectedGuests: 200,
        customer: {
          fullName: 'Ananya Verma',
          mobile: '9876543211',
          email: 'ananya@example.com',
        },
        policyConsent: false,
      });
    expect(consentRes.status).toBe(400);
    expect(consentRes.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('Creates multi-day customer booking hold with server-authoritative pricing, IST timestamps, and redacted public status lookup', async () => {
    // 2027-02-20 is Saturday (+10% -> 13,200,000), 2027-02-21 is Sunday (+10% -> 13,200,000)
    // Base subtotal = 26,400,000; 3 extra rooms * 200,000 = 600,000; Multi-day discount = -1,000,000
    // Total = 26,000,000 paise (₹2,60,000); 25% advance = 6,500,000 paise (₹65,000)
    const holdRes = await request(app)
      .post('/api/v1/bookings/hold')
      .send({
        eventId: pricedEventId,
        startDate: '2027-02-20',
        endDate: '2027-02-21',
        expectedGuests: 420,
        selectedAmenities: [{ amenityId: perUnitAmenityId, quantity: 3 }],
        customer: {
          fullName: 'Siddharth Chauhan',
          mobile: '+91 9812345678',
          email: 'Siddharth@Example.com',
        },
        additionalRequirements: 'Floral mandap setup by 4 PM',
        customerMessage: 'Visiting next week to finalize catering layout',
        policyConsent: true,
      });

    expect(holdRes.status, JSON.stringify(holdRes.body)).toBe(201);
    const booking = holdRes.body.data.booking;
    expect(booking.bookingCode).toMatch(/^VP-\d{4}-[A-Z0-9]{6}$/);
    expect(booking.status).toBe('pending_hold');
    expect(booking.paymentStatus).toBe('unpaid');
    expect(booking.customer.mobile).toBe('9812345678');
    expect(booking.customer.email).toBe('siddharth@example.com');
    expect(booking.pricing.baseSubtotalPaise).toBe(26400000);
    expect(booking.pricing.amenitiesTotalPaise).toBe(600000);
    expect(booking.pricing.discountAmountPaise).toBe(1000000);
    expect(booking.pricing.totalAmountPaise).toBe(26000000);
    expect(booking.pricing.advanceAmountPaise).toBe(6500000);
    expect(booking.createdAtIst).toContain('IST');
    expect(booking.holdExpiresAtIst).toContain('IST');

    // Public calendar reflects temporary_hold without exposing customer details
    const pubCal = await request(app).get('/api/v1/availability?month=2027-02');
    expect(pubCal.status).toBe(200);
    expect(pubCal.body.data.statusMap['2027-02-20']).toBe('temporary_hold');
    expect(pubCal.body.data.statusMap['2027-02-21']).toBe('temporary_hold');
    expect(pubCal.body.data.entries[0].bookingId).toBeUndefined();

    // Public status lookup by code strictly omits private customer PII
    const pubStatus = await request(app).get(
      `/api/v1/bookings/status/${booking.bookingCode}`
    );
    expect(pubStatus.status).toBe(200);
    const redacted = pubStatus.body.data.booking;
    expect(redacted.bookingCode).toBe(booking.bookingCode);
    expect(redacted.status).toBe('pending_hold');
    expect(redacted.pricing.totalAmountPaise).toBe(26000000);
    expect(redacted.customer).toBeUndefined();
    expect(redacted.additionalRequirements).toBeUndefined();
    expect(redacted.customerMessage).toBeUndefined();
    expect(redacted.ownerNotes).toBeUndefined();

    // Overlapping date attempt fails with 409 DATE_CONFLICT and does not leak partial date locks
    const overlapRes = await request(app)
      .post('/api/v1/bookings/hold')
      .send({
        eventId: pricedEventId,
        startDate: '2027-02-21',
        endDate: '2027-02-22',
        expectedGuests: 300,
        customer: {
          fullName: 'Karan Mehta',
          mobile: '9822334455',
          email: 'karan@example.com',
        },
        policyConsent: true,
      });
    expect(overlapRes.status).toBe(409);
    expect(overlapRes.body.error.code).toBe('DATE_CONFLICT');

    // Ensure 2027-02-22 remained completely free after the failed multi-day overlap!
    const checkFree = await request(app).get(
      '/api/v1/availability/check?startDate=2027-02-22&endDate=2027-02-22'
    );
    expect(checkFree.body.data.available).toBe(true);
  });

  it('Automatically expires stale temporary holds and releases dates for new bookings', async () => {
    const firstHold = await request(app)
      .post('/api/v1/bookings/hold')
      .send({
        eventId: pricedEventId,
        startDate: '2027-03-10',
        endDate: '2027-03-10',
        expectedGuests: 250,
        customer: {
          fullName: 'Meera Joshi',
          mobile: '9833445566',
          email: 'meera@example.com',
        },
        policyConsent: true,
      });
    expect(firstHold.status).toBe(201);
    const staleBookingId = firstHold.body.data.booking._id;
    const staleCode = firstHold.body.data.booking.bookingCode;

    // Simulate hold expiration 2 minutes ago
    const expiredDate = new Date(Date.now() - 2 * 60 * 1000);
    await Booking.updateOne(
      { _id: staleBookingId },
      { $set: { holdExpiresAt: expiredDate } }
    );
    await Availability.updateMany(
      { bookingId: staleBookingId },
      { $set: { holdExpiresAt: expiredDate } }
    );

    // Public status lookup transitions stale booking to 'expired'
    const expiredLookup = await request(app).get(
      `/api/v1/bookings/status/${staleCode}`
    );
    expect(expiredLookup.status).toBe(200);
    expect(expiredLookup.body.data.booking.status).toBe('expired');

    // Second customer can now book 2027-03-10 cleanly
    const freshHold = await request(app)
      .post('/api/v1/bookings/hold')
      .send({
        eventId: pricedEventId,
        startDate: '2027-03-10',
        endDate: '2027-03-10',
        expectedGuests: 275,
        customer: {
          fullName: 'Rahul Tiwari',
          mobile: '9844556677',
          email: 'rahul@example.com',
        },
        policyConsent: true,
      });
    expect(freshHold.status).toBe(201);
    expect(freshHold.body.data.booking.status).toBe('pending_hold');
  });

  it('Prevents double-booking under concurrent simultaneous requests (atomic mutual exclusion)', async () => {
    const concurrentRequests = Array.from({ length: 6 }, (_, idx) =>
      request(app)
        .post('/api/v1/bookings/hold')
        .send({
          eventId: pricedEventId,
          startDate: '2027-04-14',
          endDate: '2027-04-15',
          expectedGuests: 350,
          customer: {
            fullName: `Concurrent Guest ${idx + 1}`,
            mobile: `989900112${idx}`,
            email: `concurrent${idx + 1}@example.com`,
          },
          policyConsent: true,
        })
    );

    const results = await Promise.all(concurrentRequests);
    const createdResponses = results.filter((r) => r.status === 201);
    const conflictResponses = results.filter((r) => r.status === 409);

    expect(createdResponses.length).toBe(1);
    expect(conflictResponses.length).toBe(5);

    const persistedCount = await Booking.countDocuments({
      startDate: '2027-04-14',
    });
    expect(persistedCount).toBe(1);
  });

  it('Supports Owner Dashboard confirm, cancel (releasing dates), manual walk-in booking, overview metrics, and audit logs', async () => {
    // Find the active hold on 2027-04-14..2027-04-15 and confirm it as owner
    const heldDoc = await Booking.findOne({ startDate: '2027-04-14' });
    expect(heldDoc).toBeTruthy();

    const confirmRes = await request(app)
      .patch(`/api/v1/bookings/${heldDoc._id}/status`)
      .set('Cookie', ownerCookie)
      .send({
        status: 'confirmed',
        amountPaidPaise: 6000000, // ₹60,000 offline advance collected
        ownerNotes: 'UPI advance verified in person',
      });
    expect(confirmRes.status).toBe(200);
    expect(confirmRes.body.data.booking.status).toBe('confirmed');
    expect(confirmRes.body.data.booking.paymentStatus).toBe('advance_paid');

    // Calendar dates upgraded from temporary_hold to booked
    const calAfterConfirm = await request(app).get(
      '/api/v1/availability?month=2027-04'
    );
    expect(calAfterConfirm.body.data.statusMap['2027-04-14']).toBe('booked');
    expect(calAfterConfirm.body.data.statusMap['2027-04-15']).toBe('booked');

    // Owner creates a walk-in manual booking with custom quotation override
    const manualRes = await request(app)
      .post('/api/v1/bookings/manual')
      .set('Cookie', ownerCookie)
      .send({
        eventId: unpricedEventId, // Works even on unpriced event when customTotalAmountPaise is provided
        startDate: '2027-04-25',
        endDate: '2027-04-25',
        expectedGuests: 120,
        customer: {
          fullName: 'Deepak Agarwal',
          mobile: '9811223344',
          email: 'deepak.agarwal@example.com',
        },
        customTotalAmountPaise: 8500000,
        customQuotationNote: 'Corporate seminar full-day package',
        amountPaidPaise: 8500000,
        status: 'confirmed',
      });
    expect(manualRes.status).toBe(201);
    expect(manualRes.body.data.booking.source).toBe('owner_manual');
    expect(manualRes.body.data.booking.paymentStatus).toBe('fully_paid');
    expect(manualRes.body.data.booking.pricing.isCustomQuotation).toBe(true);

    // Owner cancels the 2027-04-14..2027-04-15 booking -> dates release back to available!
    const cancelRes = await request(app)
      .patch(`/api/v1/bookings/${heldDoc._id}/status`)
      .set('Cookie', ownerCookie)
      .send({
        status: 'cancelled',
        cancellationReason: 'Customer postponed celebration dates',
      });
    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.data.booking.status).toBe('cancelled');

    const checkReleased = await request(app).get(
      '/api/v1/availability/check?startDate=2027-04-14&endDate=2027-04-15'
    );
    expect(checkReleased.body.data.available).toBe(true);

    // Verify Admin Overview & AuditLog reflect Phase 6 actions
    const overview = await request(app)
      .get('/api/v1/admin/overview')
      .set('Cookie', ownerCookie);
    expect(overview.status).toBe(200);
    expect(overview.body.data.counts.confirmedBookings).toBe(1);
    expect(overview.body.data.revenue.confirmedTotalValuePaise).toBe(8500000);

    const holdAudits = await AuditLog.countDocuments({
      action: 'BOOKING_HOLD_CREATED',
    });
    expect(holdAudits).toBeGreaterThanOrEqual(3);
  });
});
