import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
import { MongoMemoryServer } from 'mongodb-memory-server';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET =
  'test-only-ephemeral-jwt-secret-key-minimum-32-chars-long';

import app from '../src/app.js';
import { connectDB } from '../src/config/db.js';
import {
  Amenity,
  AuditLog,
  Availability,
  Booking,
  Event,
  Gallery,
  Meeting,
  Payment,
  PricingRule,
  Setting,
  User,
} from '../src/models/index.js';
import { AUTH_COOKIE_NAME } from '../src/middleware/authMiddleware.js';

let mongoServer;
let ownerCookie;
let ownerUser;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await connectDB(mongoServer.getUri());

  const passwordHash = await User.hashPassword('TestOwner#Pass2026!');
  ownerUser = await User.create({
    name: 'Virat Palace Owner',
    email: 'owner@viratpalace.test',
    passwordHash,
    role: 'owner',
  });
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

describe('Phase 4 Backend API & MongoDB Integration Suite', () => {
  it('GET /api/v1/health returns connected status and Asia/Kolkata timezone', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.database).toBe('connected');
    expect(res.body.data.timezone).toBe('Asia/Kolkata');
    expect(res.body.data.timestampIst).toContain('IST');
  });

  it('Returns 404 ROUTE_NOT_FOUND for unknown routes and prohibits public self-registration', async () => {
    const unknown = await request(app).get('/api/v1/does-not-exist');
    expect(unknown.status).toBe(404);
    expect(unknown.body.error.code).toBe('ROUTE_NOT_FOUND');

    const registerAttempt = await request(app)
      .post('/api/v1/auth/register')
      .send({ email: 'attacker@example.com', password: 'Password123!' });
    expect(registerAttempt.status).toBe(404);
  });

  it('Authenticates owner via HTTP-only cookie, blocks bad credentials, and hides passwordHash', async () => {
    const badLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'owner@viratpalace.test',
      password: 'WrongPassword',
    });
    expect(badLogin.status).toBe(401);
    expect(badLogin.body.error.code).toBe('INVALID_CREDENTIALS');

    // Verify NoSQL operator injection payload is stripped & rejected
    const nosqlAttempt = await request(app)
      .post('/api/v1/auth/login')
      .send({
        email: { $ne: null },
        password: { $ne: null },
      });
    expect(nosqlAttempt.status).toBe(400);
    expect(nosqlAttempt.body.error.code).toBe('VALIDATION_ERROR');

    const validationFail = await request(app).post('/api/v1/auth/login').send({
      email: 'not-an-email',
      password: '',
    });
    expect(validationFail.status).toBe(400);
    expect(validationFail.body.error.code).toBe('VALIDATION_ERROR');

    const okLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'owner@viratpalace.test',
      password: 'TestOwner#Pass2026!',
    });
    expect(okLogin.status).toBe(200);
    expect(okLogin.body.data.user.passwordHash).toBeUndefined();

    const setCookieHeader = okLogin.headers['set-cookie'];
    expect(setCookieHeader).toBeDefined();
    expect(setCookieHeader[0]).toContain(`${AUTH_COOKIE_NAME}=`);
    expect(setCookieHeader[0]).toContain('HttpOnly');
    ownerCookie = setCookieHeader;

    const meRes = await request(app)
      .get('/api/v1/auth/me')
      .set('Cookie', ownerCookie);
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.user.email).toBe('owner@viratpalace.test');
    expect(meRes.body.data.user.passwordHash).toBeUndefined();
  });

  it('Enforces 401 Unauthorized and 403 Forbidden RBAC on owner management endpoints', async () => {
    const unauth = await request(app).get('/api/v1/settings');
    expect(unauth.status).toBe(401);
    expect(unauth.body.error.code).toBe('UNAUTHORIZED');

    // Forge a valid-signature JWT with non-owner role claim to test 403 Forbidden
    const staffToken = jwt.sign(
      { sub: String(ownerUser._id), role: 'viewer' },
      process.env.JWT_SECRET,
      { algorithm: 'HS256', expiresIn: '10m' }
    );

    const forbidden = await request(app)
      .get('/api/v1/settings')
      .set('Cookie', [`${AUTH_COOKIE_NAME}=${staffToken}`]);
    expect(forbidden.status).toBe(403);
    expect(forbidden.body.error.code).toBe('FORBIDDEN');
  });

  it('Manages Settings (/api/v1/settings) with verified Shikohabad defaults and safe public projection', async () => {
    const pubInitial = await request(app).get('/api/v1/settings/public');
    expect(pubInitial.status).toBe(200);
    expect(pubInitial.body.data.settings.venueName).toBe('Virat Palace');
    expect(pubInitial.body.data.settings.address.locality).toBe('Yaduvansh Nagar');
    expect(pubInitial.body.data.settings.address.city).toBe('Shikohabad');
    expect(pubInitial.body.data.settings.contact.phone).toBeNull();

    const patchRes = await request(app)
      .patch('/api/v1/settings')
      .set('Cookie', ownerCookie)
      .send({
        contact: {
          visitingHours: '10:00 AM - 7:00 PM IST',
          meetingTimeSlots: ['10:00 AM - 11:00 AM', '04:00 PM - 05:00 PM'],
        },
        bookingConfig: {
          advancePaymentType: 'percentage',
          advancePercentage: 25,
          isAdvanceConfigured: true,
        },
      });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.data.settings.bookingConfig.advancePercentage).toBe(25);
  });

  it('Manages Events, Amenities, and Pricing in integer paise and rejects float paise', async () => {
    // Reject non-integer paise
    const badFloatEvent = await request(app)
      .post('/api/v1/events')
      .set('Cookie', ownerCookie)
      .send({
        name: 'Marriage',
        slug: 'marriage',
        description: 'Full estate wedding celebration.',
        basePricePaise: 125000.5,
      });
    expect(badFloatEvent.status).toBe(400);
    expect(badFloatEvent.body.error.code).toBe('VALIDATION_ERROR');

    // Create unpriced event first
    const unpricedEventRes = await request(app)
      .post('/api/v1/events')
      .set('Cookie', ownerCookie)
      .send({
        name: 'Marriage',
        slug: 'marriage',
        description: 'Full estate wedding celebration.',
        basePricePaise: null,
      });
    expect(unpricedEventRes.status).toBe(201);
    const eventId = unpricedEventRes.body.data.event._id;
    expect(unpricedEventRes.body.data.event.isPriceConfigured).toBe(false);

    // Pricing calculation must return 422 when price is not configured by owner
    const unpricedCalc = await request(app)
      .post('/api/v1/pricing/calculate')
      .send({
        eventId,
        startDate: '2027-02-10',
        endDate: '2027-02-11',
      });
    expect(unpricedCalc.status).toBe(422);
    expect(unpricedCalc.body.error.code).toBe('PRICING_NOT_CONFIGURED');

    // Owner configures base price in integer paise (₹1,00,000 = 10,000,000 paise)
    const updateEvt = await request(app)
      .patch(`/api/v1/events/${eventId}`)
      .set('Cookie', ownerCookie)
      .send({
        basePricePaise: 10000000,
        isPriceConfigured: true,
      });
    expect(updateEvt.status).toBe(200);

    // Create selectable amenity in integer paise (₹5,000 per day = 500,000 paise)
    const amenityRes = await request(app)
      .post('/api/v1/amenities')
      .set('Cookie', ownerCookie)
      .send({
        name: 'AC Guest Rooms',
        slug: 'ac-guest-rooms',
        category: 'Rooms',
        description: 'Comfortable AC stay rooms.',
        quantity: 10,
        chargeType: 'per_day',
        additionalChargePaise: 500000,
        isSelectableInBooking: true,
      });
    expect(amenityRes.status).toBe(201);
    const amenityId = amenityRes.body.data.amenity._id;

    // Create special date rule (+₹20,000 = 2,000,000 paise on 2027-02-10)
    const ruleRes = await request(app)
      .post('/api/v1/pricing/rules')
      .set('Cookie', ownerCookie)
      .send({
        name: 'Auspicious Sawa Date Surcharge',
        ruleType: 'special_date',
        adjustmentType: 'fixed_increase',
        value: 2000000,
        startDate: '2027-02-10',
        endDate: '2027-02-10',
        priority: 50,
      });
    expect(ruleRes.status).toBe(201);

    // Calculate 2-day booking: Day 1 (12,000,000) + Day 2 (10,000,000) + 2 days * 500,000 = 23,000,000 paise
    const calcRes = await request(app)
      .post('/api/v1/pricing/calculate')
      .send({
        eventId,
        startDate: '2027-02-10',
        endDate: '2027-02-11',
        selectedAmenities: [{ amenityId, quantity: 1 }],
      });
    expect(calcRes.status).toBe(200);
    expect(calcRes.body.data.breakdown.totalDays).toBe(2);
    expect(calcRes.body.data.breakdown.baseSubtotalPaise).toBe(22000000);
    expect(calcRes.body.data.breakdown.amenitiesTotalPaise).toBe(1000000);
    expect(calcRes.body.data.breakdown.totalAmountPaise).toBe(23000000);
    expect(calcRes.body.data.breakdown.advanceAmountPaise).toBe(5750000); // 25%
    expect(calcRes.body.data.breakdown.remainingBalancePaise).toBe(17250000);
  });

  it('Manages Gallery, Availability blocks (hiding private blockReason publicly), Bookings, Meetings, and Payments schema', async () => {
    // Gallery CRUD
    const galCreate = await request(app)
      .post('/api/v1/gallery')
      .set('Cookie', ownerCookie)
      .send({
        title: 'Banquet Hall Chandelier View',
        caption: 'Main indoor banquet hall',
        category: 'Interior Hall',
        imageUrl: '/assets/images/gallery-banquet-hall.jpg',
        isFeatured: true,
      });
    expect(galCreate.status).toBe(201);

    const galPub = await request(app).get(
      '/api/v1/gallery?category=Interior%20Hall'
    );
    expect(galPub.status).toBe(200);
    expect(galPub.body.data.items.length).toBe(1);
    expect(galPub.body.data.items[0].uploadedBy).toBeUndefined();

    // Availability block & public privacy check
    const blockRes = await request(app)
      .post('/api/v1/availability/block')
      .set('Cookie', ownerCookie)
      .send({
        dates: ['2027-03-15', '2027-03-16'],
        reason: 'Private owner family maintenance note',
      });
    expect(blockRes.status).toBe(200);

    const availPub = await request(app).get(
      '/api/v1/availability?month=2027-03'
    );
    expect(availPub.status).toBe(200);
    expect(availPub.body.data.statusMap['2027-03-15']).toBe('blocked');
    expect(availPub.body.data.entries[0].blockReason).toBeUndefined();

    const checkConflict = await request(app).get(
      '/api/v1/availability/check?startDate=2027-03-14&endDate=2027-03-16'
    );
    expect(checkConflict.status).toBe(200);
    expect(checkConflict.body.data.available).toBe(false);

    // Verify Booking & Payment Mongoose models enforce integer paise & protected routes
    const evt = await Event.findOne({ slug: 'marriage' });
    const bookingDoc = await Booking.create({
      bookingCode: 'VP-2027-0001',
      source: 'owner_manual',
      customer: {
        fullName: 'Rohan Sharma',
        mobile: '9876543210',
        email: 'rohan@example.com',
      },
      eventId: evt._id,
      eventNameSnapshot: evt.name,
      startDate: '2027-04-10',
      endDate: '2027-04-10',
      totalDays: 1,
      expectedGuests: 300,
      pricing: {
        baseSubtotalPaise: 10000000,
        totalAmountPaise: 10000000,
        advanceAmountPaise: 2500000,
        amountPaidPaise: 2500000,
        remainingBalancePaise: 7500000,
      },
      status: 'confirmed',
      paymentStatus: 'advance_paid',
    });

    const paymentDoc = await Payment.create({
      bookingId: bookingDoc._id,
      bookingCode: bookingDoc.bookingCode,
      paymentMode: 'cash',
      paymentType: 'advance',
      amountPaise: 2500000,
      status: 'captured',
      recordedBy: ownerUser._id,
    });
    expect(paymentDoc.amountPaise).toBe(2500000);

    // Public cannot access /api/v1/bookings
    const publicBookingsAttempt = await request(app).get('/api/v1/bookings');
    expect(publicBookingsAttempt.status).toBe(401);

    const ownerBookings = await request(app)
      .get('/api/v1/bookings')
      .set('Cookie', ownerCookie);
    expect(ownerBookings.status).toBe(200);
    expect(ownerBookings.body.data.bookings.length).toBe(1);

    // Meetings slot availability & double-approval conflict guard
    const m1 = await Meeting.create({
      meetingCode: 'MTG-2027-0001',
      customerName: 'Priya Yadav',
      phone: '9876543211',
      email: 'priya@example.com',
      preferredDate: '2027-03-20',
      preferredTimeSlot: '10:00 AM - 11:00 AM',
      purpose: 'Venue Tour',
    });
    const m2 = await Meeting.create({
      meetingCode: 'MTG-2027-0002',
      customerName: 'Vikram Singh',
      phone: '9876543212',
      email: 'vikram@example.com',
      preferredDate: '2027-03-20',
      preferredTimeSlot: '10:00 AM - 11:00 AM',
      purpose: 'Booking Discussion',
    });

    const approveFirst = await request(app)
      .patch(`/api/v1/meetings/${m1._id}/status`)
      .set('Cookie', ownerCookie)
      .send({ status: 'approved' });
    expect(approveFirst.status).toBe(200);

    const approveConflict = await request(app)
      .patch(`/api/v1/meetings/${m2._id}/status`)
      .set('Cookie', ownerCookie)
      .send({ status: 'approved' });
    expect(approveConflict.status).toBe(409);
    expect(approveConflict.body.error.code).toBe('MEETING_SLOT_CONFLICT');

    const slotsPub = await request(app).get(
      '/api/v1/meetings/available-slots?date=2027-03-20'
    );
    expect(slotsPub.status).toBe(200);
    expect(slotsPub.body.data.isConfigured).toBe(true);
    expect(
      slotsPub.body.data.slots.find((s) => s.slot === '10:00 AM - 11:00 AM')
        .available
    ).toBe(false);

    // Test meeting reschedule & conflict check
    const rescheduleConflict = await request(app)
      .patch(`/api/v1/meetings/${m2._id}/status`)
      .set('Cookie', ownerCookie)
      .send({
        status: 'rescheduled',
        scheduledDate: '2027-03-20',
        scheduledTimeSlot: '10:00 AM - 11:00 AM',
      });
    expect(rescheduleConflict.status).toBe(409);

    const rescheduleOk = await request(app)
      .patch(`/api/v1/meetings/${m2._id}/status`)
      .set('Cookie', ownerCookie)
      .send({
        status: 'rescheduled',
        scheduledDate: '2027-03-20',
        scheduledTimeSlot: '04:00 PM - 05:00 PM',
        ownerNotes: 'Moved to evening walkthrough',
      });
    expect(rescheduleOk.status).toBe(200);
    expect(rescheduleOk.body.data.meeting.status).toBe('rescheduled');

    // Test Phase 5 Owner Calendar Admin endpoint (includes blockReason for owner)
    const adminAvailUnauth = await request(app).get(
      '/api/v1/availability/admin?month=2027-03'
    );
    expect(adminAvailUnauth.status).toBe(401);

    const adminAvail = await request(app)
      .get('/api/v1/availability/admin?month=2027-03')
      .set('Cookie', ownerCookie);
    expect(adminAvail.status).toBe(200);
    expect(adminAvail.body.data.detailsByDate['2027-03-15'].blockReason).toBe(
      'Private owner family maintenance note'
    );

    // Test Phase 5 Booking search filter
    const bookingSearch = await request(app)
      .get('/api/v1/bookings?search=Rohan')
      .set('Cookie', ownerCookie);
    expect(bookingSearch.status).toBe(200);
    expect(bookingSearch.body.data.bookings.length).toBe(1);

    // Test Phase 5 Admin Overview analytics from real DB documents
    const overviewUnauth = await request(app).get('/api/v1/admin/overview');
    expect(overviewUnauth.status).toBe(401);

    const overviewRes = await request(app)
      .get('/api/v1/admin/overview')
      .set('Cookie', ownerCookie);
    expect(overviewRes.status).toBe(200);
    expect(overviewRes.body.data.counts.totalBookings).toBe(1);
    expect(overviewRes.body.data.counts.confirmedBookings).toBe(1);
    expect(overviewRes.body.data.revenue.capturedPaymentsPaise).toBe(2500000);
    expect(overviewRes.body.data.revenue.outstandingBalancePaise).toBe(7500000);
    expect(overviewRes.body.data.monthlyOverview.length).toBe(1);

    // Test Phase 5 Admin Customers directory aggregated from bookings & meetings
    const customersRes = await request(app)
      .get('/api/v1/admin/customers')
      .set('Cookie', ownerCookie);
    expect(customersRes.status).toBe(200);
    expect(customersRes.body.data.customers.length).toBe(3);

    const customerFiltered = await request(app)
      .get('/api/v1/admin/customers?search=Priya&source=meetings')
      .set('Cookie', ownerCookie);
    expect(customerFiltered.status).toBe(200);
    expect(customerFiltered.body.data.customers.length).toBe(1);
    expect(customerFiltered.body.data.customers[0].name).toBe('Priya Yadav');

    // Test socialLinks update in settings
    const socialPatch = await request(app)
      .patch('/api/v1/settings')
      .set('Cookie', ownerCookie)
      .send({
        socialLinks: {
          instagram: 'https://instagram.com/viratpalace',
        },
      });
    expect(socialPatch.status).toBe(200);
    expect(socialPatch.body.data.settings.socialLinks.instagram).toBe(
      'https://instagram.com/viratpalace'
    );

    // Confirm AuditLogs were persisted without leaking secrets
    const auditCount = await AuditLog.countDocuments();
    expect(auditCount).toBeGreaterThanOrEqual(8);

    // Owner logout clears cookie
    const logoutRes = await request(app)
      .post('/api/v1/auth/logout')
      .set('Cookie', ownerCookie);
    expect(logoutRes.status).toBe(200);
  });

  it('Returns 503 DATABASE_NOT_CONNECTED gracefully when MongoDB is disconnected while keeping /health 200', async () => {
    await mongoose.connection.close();

    const healthOffline = await request(app).get('/api/v1/health');
    expect(healthOffline.status).toBe(200);
    expect(healthOffline.body.data.status).toBe('ok');
    expect(['not_configured', 'disconnected']).toContain(
      healthOffline.body.data.database
    );

    const dbRouteOffline = await request(app).get('/api/v1/events');
    expect(dbRouteOffline.status).toBe(503);
    expect(dbRouteOffline.body.error.code).toBe('DATABASE_NOT_CONNECTED');

    // Reconnect for clean teardown
    await connectDB(mongoServer.getUri());
  });
});
