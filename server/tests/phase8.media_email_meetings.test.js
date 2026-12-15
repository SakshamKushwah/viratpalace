import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
import { MongoMemoryServer } from 'mongodb-memory-server';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET =
  'test-only-phase8-jwt-secret-key-minimum-32-characters';

import app from '../src/app.js';
import { connectDB } from '../src/config/db.js';
import { setCloudinaryClientForTesting } from '../src/config/cloudinary.js';
import { setMailTransporterForTesting } from '../src/config/mailer.js';
import { setRazorpayClientForTesting } from '../src/config/razorpay.js';
import {
  computeRazorpayOrderPaymentHmac,
  computeRazorpayWebhookHmac,
} from '../src/utils/cryptoUtils.js';
import { handleRazorpayWebhook } from '../src/services/paymentService.js';
import { AUTH_COOKIE_NAME } from '../src/middleware/authMiddleware.js';
import {
  Amenity,
  AuditLog,
  Booking,
  Event,
  Gallery,
  Meeting,
  Setting,
  User,
} from '../src/models/index.js';

const MOCK_RZP_KEY_ID = 'rzp_test_Phase8Key01';
const MOCK_RZP_SECRET = 'mock_phase8_razorpay_secret_do_not_expose';
const MOCK_WEBHOOK_SECRET = 'mock_phase8_webhook_secret_key';

// Valid minimal binary headers passing magic-byte checks (>= 16 bytes)
const VALID_PNG_BUFFER = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  Buffer.from('IHDR_TEST_PAYLOAD_BYTES', 'ascii'),
]);

const VALID_JPEG_BUFFER = Buffer.concat([
  Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]),
  Buffer.from('JFIF\x00\x01\x01\x00\x00\x01\x00\x01\x00\x00', 'binary'),
]);

const VALID_WEBP_BUFFER = Buffer.concat([
  Buffer.from('RIFF', 'ascii'),
  Buffer.from([0x24, 0x00, 0x00, 0x00]),
  Buffer.from('WEBPVP8 ', 'ascii'),
  Buffer.alloc(12, 0),
]);

let mongoServer;
let ownerCookie;
let ownerUser;
let eventId;
let orderSeq = 1;
const mockGatewayPayments = new Map();

let sentEmails = [];
let shouldFailSmtp = false;

let uploadedCloudinaryAssets = [];
let destroyedCloudinaryIds = [];
let shouldFailCloudinaryDestroy = false;

function installMockMailer() {
  setMailTransporterForTesting({
    fromEmail: 'notifications@viratpalace.test',
    async sendMail(mailOptions) {
      if (shouldFailSmtp) {
        const err = new Error('connect ECONNREFUSED 127.0.0.1:587');
        err.code = 'ECONNREFUSED';
        throw err;
      }
      sentEmails.push(mailOptions);
      return { messageId: `<msg_${sentEmails.length}@viratpalace.test>` };
    },
  });
}

function installMockCloudinary() {
  setCloudinaryClientForTesting({
    uploader: {
      upload_stream(options, callback) {
        const chunks = [];
        return {
          end(buffer) {
            if (buffer) chunks.push(buffer);
            const totalBuf = Buffer.concat(chunks);
            const fullPublicId = `${options.folder}/${options.public_id}`;
            const uploaded = {
              public_id: fullPublicId,
              secure_url: `https://res.cloudinary.com/demo-virat-palace/image/upload/v1/${fullPublicId}.jpg`,
              width: 1200,
              height: 800,
              format: 'jpg',
              bytes: totalBuf.length,
            };
            uploadedCloudinaryAssets.push(uploaded);
            callback(null, uploaded);
          },
        };
      },
      async destroy(publicId) {
        destroyedCloudinaryIds.push(publicId);
        if (shouldFailCloudinaryDestroy) {
          throw new Error('Simulated remote Cloudinary network timeout');
        }
        return { result: 'ok' };
      },
    },
  });
}

function installMockRazorpay() {
  setRazorpayClientForTesting({
    publicKeyId: MOCK_RZP_KEY_ID,
    keySecret: MOCK_RZP_SECRET,
    orders: {
      async create({ amount, currency, receipt, notes }) {
        return {
          id: `order_phase8_${orderSeq++}`,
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
      async fetch(paymentId) {
        if (!mockGatewayPayments.has(paymentId)) {
          throw new Error('Payment not found');
        }
        return mockGatewayPayments.get(paymentId);
      },
    },
  });
}

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await connectDB(mongoServer.getUri());

  const passwordHash = await User.hashPassword('Phase8Owner#Pass2026!');
  ownerUser = await User.create({
    name: 'Manoj Kumar Test Owner',
    email: 'owner.phase8@viratpalace.test',
    passwordHash,
    role: 'owner',
  });

  const loginRes = await request(app).post('/api/v1/auth/login').send({
    email: 'owner.phase8@viratpalace.test',
    password: 'Phase8Owner#Pass2026!',
  });
  expect(loginRes.status).toBe(200);
  ownerCookie = loginRes.headers['set-cookie'];

  // Seed a priced event category (₹1,20,000 = 12,000,000 paise)
  const evtRes = await request(app)
    .post('/api/v1/events')
    .set('Cookie', ownerCookie)
    .send({
      name: 'Marriage',
      slug: 'marriage',
      description: 'Grand full-estate marriage celebration.',
      basePricePaise: 12000000,
      isPriceConfigured: true,
    });
  expect(evtRes.status).toBe(201);
  eventId = evtRes.body.data.event._id;

  // Configure official owner email & 25% advance payment rule (leave meeting slots empty initially to test 422)
  await Setting.findOneAndUpdate(
    { key: 'main' },
    {
      $set: {
        'contact.email': 'concierge@viratpalace.test',
        'contact.meetingTimeSlots': [],
        'bookingConfig.isAdvanceConfigured': true,
        'bookingConfig.advancePaymentType': 'percentage',
        'bookingConfig.advancePercentage': 25,
      },
    },
    { upsert: true, new: true }
  );
});

beforeEach(() => {
  sentEmails = [];
  shouldFailSmtp = false;
  shouldFailCloudinaryDestroy = false;
  installMockMailer();
  installMockCloudinary();
  installMockRazorpay();
});

afterAll(async () => {
  setCloudinaryClientForTesting(null);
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

describe('Phase 8 Suite — Cloudinary Uploads, Transactional Emails & Live Meeting Booking', () => {
  it('Enforces strict owner authentication (401/403) and 503 boundary on upload endpoints', async () => {
    const unauthUpload = await request(app)
      .post('/api/v1/uploads/image')
      .field('target', 'gallery')
      .attach('image', VALID_PNG_BUFFER, {
        filename: 'hall.png',
        contentType: 'image/png',
      });
    expect(unauthUpload.status).toBe(401);

    const viewerToken = jwt.sign(
      { sub: String(ownerUser._id), role: 'viewer' },
      process.env.JWT_SECRET,
      { algorithm: 'HS256', expiresIn: '10m' }
    );
    const forbiddenDelete = await request(app)
      .delete('/api/v1/uploads/image')
      .set('Cookie', [`${AUTH_COOKIE_NAME}=${viewerToken}`])
      .send({ publicId: 'virat-palace/gallery/sample' });
    expect(forbiddenDelete.status).toBe(403);

    // Temporarily unset mock Cloudinary client to test clean 503 configuration boundary
    setCloudinaryClientForTesting(null);
    const statusUnconfigured = await request(app)
      .get('/api/v1/uploads/status')
      .set('Cookie', ownerCookie);
    expect(statusUnconfigured.status).toBe(200);
    expect(statusUnconfigured.body.data.isCloudinaryConfigured).toBe(false);

    const upload503 = await request(app)
      .post('/api/v1/uploads/image')
      .set('Cookie', ownerCookie)
      .field('target', 'gallery')
      .attach('image', VALID_PNG_BUFFER, {
        filename: 'hall.png',
        contentType: 'image/png',
      });
    expect(upload503.status).toBe(503);
    expect(upload503.body.error.code).toBe('CLOUDINARY_NOT_CONFIGURED');
  });

  it('Validates binary magic bytes, MIME match, and 5 MB size limits while routing uploads to organized Cloudinary folders', async () => {
    // 1. Disguised script/SVG uploaded with image/jpeg MIME must fail binary signature check
    const fakeJpeg = Buffer.from(
      '<svg onload="alert(1)">not a real jpeg</svg>',
      'utf8'
    );
    const fakeRes = await request(app)
      .post('/api/v1/uploads/image')
      .set('Cookie', ownerCookie)
      .field('target', 'gallery')
      .attach('image', fakeJpeg, {
        filename: 'malicious.jpg',
        contentType: 'image/jpeg',
      });
    expect(fakeRes.status).toBe(400);
    expect(fakeRes.body.error.code).toBe('INVALID_IMAGE_SIGNATURE');

    // 2. Real PNG bytes declared as image/jpeg must fail MIME-vs-signature match
    const mismatchRes = await request(app)
      .post('/api/v1/uploads/image')
      .set('Cookie', ownerCookie)
      .field('target', 'gallery')
      .attach('image', VALID_PNG_BUFFER, {
        filename: 'spoofed.jpg',
        contentType: 'image/jpeg',
      });
    expect(mismatchRes.status).toBe(400);
    expect(mismatchRes.body.error.code).toBe('MIME_SIGNATURE_MISMATCH');

    // 3. Unsupported GIF MIME must be rejected
    const gifRes = await request(app)
      .post('/api/v1/uploads/image')
      .set('Cookie', ownerCookie)
      .field('target', 'gallery')
      .attach('image', Buffer.from('GIF89a000000000000', 'ascii'), {
        filename: 'anim.gif',
        contentType: 'image/gif',
      });
    expect(gifRes.status).toBe(400);
    expect(gifRes.body.error.code).toBe('INVALID_IMAGE_MIME');

    // 4. Oversized > 5 MB file must be rejected by Multer
    const oversizedPng = Buffer.concat([
      VALID_PNG_BUFFER,
      Buffer.alloc(5 * 1024 * 1024 + 1024, 0),
    ]);
    const largeRes = await request(app)
      .post('/api/v1/uploads/image')
      .set('Cookie', ownerCookie)
      .field('target', 'gallery')
      .attach('image', oversizedPng, {
        filename: 'huge.png',
        contentType: 'image/png',
      });
    expect(largeRes.status).toBe(400);
    expect(largeRes.body.error.code).toBe('FILE_TOO_LARGE');

    // 5. Valid PNG, JPEG, and WebP uploads into gallery, amenities, and profile folders
    const galUpload = await request(app)
      .post('/api/v1/uploads/image')
      .set('Cookie', ownerCookie)
      .field('target', 'gallery')
      .attach('image', VALID_PNG_BUFFER, {
        filename: 'courtyard.png',
        contentType: 'image/png',
      });
    expect(galUpload.status).toBe(201);
    expect(galUpload.body.data.asset.publicId).toMatch(
      /^virat-palace\/gallery\/gallery_/
    );
    expect(galUpload.body.data.asset.secureUrl).toContain(
      'https://res.cloudinary.com/'
    );
    expect(JSON.stringify(galUpload.body)).not.toContain('api_secret');

    const amenityUpload = await request(app)
      .post('/api/v1/uploads/image')
      .set('Cookie', ownerCookie)
      .field('target', 'amenities')
      .attach('image', VALID_JPEG_BUFFER, {
        filename: 'suite.jpg',
        contentType: 'image/jpeg',
      });
    expect(amenityUpload.status).toBe(201);
    expect(amenityUpload.body.data.asset.publicId).toMatch(
      /^virat-palace\/amenities\/amenities_/
    );

    const profileUpload = await request(app)
      .post('/api/v1/uploads/image')
      .set('Cookie', ownerCookie)
      .field('target', 'profile')
      .attach('image', VALID_WEBP_BUFFER, {
        filename: 'owner.webp',
        contentType: 'image/webp',
      });
    expect(profileUpload.status).toBe(201);
    expect(profileUpload.body.data.asset.publicId).toMatch(
      /^virat-palace\/profile\/profile_/
    );
  });

  it('Persists Cloudinary publicIds across Gallery, Amenities, and Settings and cleans up old assets safely on replacement or deletion', async () => {
    destroyedCloudinaryIds = [];

    // Create Gallery item with Cloudinary publicId, then replace it, then delete it
    const g1 = await request(app)
      .post('/api/v1/gallery')
      .set('Cookie', ownerCookie)
      .send({
        title: 'Royal Stage Mandap',
        category: 'Stage',
        imageUrl:
          'https://res.cloudinary.com/demo/image/upload/v1/virat-palace/gallery/stage_old.jpg',
        publicId: 'virat-palace/gallery/stage_old',
      });
    expect(g1.status).toBe(201);
    const galleryId = g1.body.data.item._id;

    // Replace gallery image -> old publicId must be destroyed
    const gReplace = await request(app)
      .patch(`/api/v1/gallery/${galleryId}`)
      .set('Cookie', ownerCookie)
      .send({
        imageUrl:
          'https://res.cloudinary.com/demo/image/upload/v1/virat-palace/gallery/stage_new.jpg',
        publicId: 'virat-palace/gallery/stage_new',
      });
    expect(gReplace.status).toBe(200);
    expect(destroyedCloudinaryIds).toContain('virat-palace/gallery/stage_old');

    // Simulate remote Cloudinary destroy error during DB deletion -> DB deletion MUST still succeed cleanly
    shouldFailCloudinaryDestroy = true;
    const gDel = await request(app)
      .delete(`/api/v1/gallery/${galleryId}`)
      .set('Cookie', ownerCookie);
    expect(gDel.status).toBe(200);
    expect(await Gallery.findById(galleryId)).toBeNull();
    expect(destroyedCloudinaryIds).toContain('virat-palace/gallery/stage_new');
    shouldFailCloudinaryDestroy = false;

    // Amenity with Cloudinary asset + deletion cleanup
    const amCreate = await request(app)
      .post('/api/v1/amenities')
      .set('Cookie', ownerCookie)
      .send({
        name: 'Bridal Suite Room',
        slug: 'bridal-suite-room',
        category: 'Rooms',
        description: 'Luxury air-conditioned bridal suite.',
        imageUrls: [
          'https://res.cloudinary.com/demo/image/upload/v1/virat-palace/amenities/bridal_1.jpg',
        ],
        imageAssets: [
          {
            url: 'https://res.cloudinary.com/demo/image/upload/v1/virat-palace/amenities/bridal_1.jpg',
            publicId: 'virat-palace/amenities/bridal_1',
          },
        ],
      });
    expect(amCreate.status).toBe(201);
    const amenityId = amCreate.body.data.amenity._id;

    const amDel = await request(app)
      .delete(`/api/v1/amenities/${amenityId}`)
      .set('Cookie', ownerCookie);
    expect(amDel.status).toBe(200);
    expect(await Amenity.findById(amenityId)).toBeNull();
    expect(destroyedCloudinaryIds).toContain('virat-palace/amenities/bridal_1');

    // Owner Portrait replacement in Settings
    await request(app)
      .patch('/api/v1/settings')
      .set('Cookie', ownerCookie)
      .send({
        ownerPublicProfile: {
          name: 'Manoj Kumar',
          photoUrl:
            'https://res.cloudinary.com/demo/image/upload/v1/virat-palace/profile/portrait_v1.jpg',
          photoPublicId: 'virat-palace/profile/portrait_v1',
        },
      });

    await request(app)
      .patch('/api/v1/settings')
      .set('Cookie', ownerCookie)
      .send({
        ownerPublicProfile: {
          name: 'Manoj Kumar',
          photoUrl:
            'https://res.cloudinary.com/demo/image/upload/v1/virat-palace/profile/portrait_v2.jpg',
          photoPublicId: 'virat-palace/profile/portrait_v2',
        },
      });
    expect(destroyedCloudinaryIds).toContain(
      'virat-palace/profile/portrait_v1'
    );
  });

  it('Handles the complete Public Meeting Booking workflow, slot conflicts, state transitions, and meeting emails', async () => {
    // 1. Fails with 422 when visiting time slots are not yet configured by owner
    const unconfiguredRes = await request(app)
      .post('/api/v1/meetings')
      .send({
        customerName: 'Ananya Verma',
        phone: '+91 9876543210',
        email: 'ananya@example.com',
        purpose: 'Venue Tour',
        preferredDate: '2027-04-18',
        preferredTimeSlot: '11:00 AM - 12:00 PM',
        message: 'Inspecting lawn and indoor banquet hall.',
      });
    expect(unconfiguredRes.status).toBe(422);
    expect(unconfiguredRes.body.error.code).toBe(
      'MEETING_SLOTS_NOT_CONFIGURED'
    );

    // 2. Owner configures official meeting slots
    const patchSlots = await request(app)
      .patch('/api/v1/settings')
      .set('Cookie', ownerCookie)
      .send({
        contact: {
          email: 'concierge@viratpalace.test',
          meetingTimeSlots: [
            '11:00 AM - 12:00 PM',
            '03:00 PM - 04:00 PM',
            '05:00 PM - 06:00 PM',
          ],
        },
      });
    expect(patchSlots.status).toBe(200);

    // 3. Rejects past date and unconfigured time slot
    const pastRes = await request(app).post('/api/v1/meetings').send({
      customerName: 'Ananya Verma',
      phone: '9876543210',
      email: 'ananya@example.com',
      purpose: 'Venue Tour',
      preferredDate: '2020-01-01',
      preferredTimeSlot: '11:00 AM - 12:00 PM',
    });
    expect(pastRes.status).toBe(400);
    expect(pastRes.body.error.code).toBe('PAST_DATE_NOT_ALLOWED');

    const badSlotRes = await request(app).post('/api/v1/meetings').send({
      customerName: 'Ananya Verma',
      phone: '9876543210',
      email: 'ananya@example.com',
      purpose: 'Venue Tour',
      preferredDate: '2027-04-18',
      preferredTimeSlot: '02:00 AM - 03:00 AM',
    });
    expect(badSlotRes.status).toBe(400);
    expect(badSlotRes.body.error.code).toBe('INVALID_MEETING_TIME_SLOT');

    // 4. Valid public meeting submission creates pending MTG record & sends Customer + Owner emails
    sentEmails = [];
    const createRes = await request(app).post('/api/v1/meetings').send({
      customerName: 'Ananya Verma',
      phone: '+91-98765-43210',
      email: 'ANANYA@example.com',
      purpose: 'Payment / Planning',
      preferredDate: '2027-04-18',
      preferredTimeSlot: '11:00 AM - 12:00 PM',
      message: 'Family walkthrough for 400 guests.',
    });
    expect(createRes.status).toBe(201);
    const meeting1 = createRes.body.data.meeting;
    expect(meeting1.meetingCode).toMatch(/^MTG-\d{4}-[A-Z0-9]+$/);
    expect(meeting1.status).toBe('pending');
    expect(meeting1.purpose).toBe('Payment/Planning');
    expect(meeting1.phone).toBe('9876543210');
    expect(meeting1.email).toBe('ananya@example.com');
    expect(meeting1.createdAtIst).toContain('IST');

    expect(sentEmails.length).toBe(2);
    expect(sentEmails.map((m) => m.to)).toEqual(
      expect.arrayContaining([
        'ananya@example.com',
        'concierge@viratpalace.test',
      ])
    );
    expect(sentEmails[0].html).toContain('#17243A');
    expect(sentEmails[0].html).toContain(meeting1.meetingCode);

    // 5. Blocks duplicate pending request from the same visitor for the same date & slot
    const dupRes = await request(app).post('/api/v1/meetings').send({
      customerName: 'Ananya Verma',
      phone: '9876543210',
      email: 'ananya@example.com',
      purpose: 'Venue Tour',
      preferredDate: '2027-04-18',
      preferredTimeSlot: '11:00 AM - 12:00 PM',
    });
    expect(dupRes.status).toBe(409);
    expect(dupRes.body.error.code).toBe('DUPLICATE_MEETING_REQUEST');

    // 6. Second visitor submits pending request on a different slot (03:00 PM - 04:00 PM)
    const createRes2 = await request(app).post('/api/v1/meetings').send({
      customerName: 'Karan Yadav',
      phone: '9811122233',
      email: 'karan@example.com',
      purpose: 'Custom Quotation',
      preferredDate: '2027-04-18',
      preferredTimeSlot: '03:00 PM - 04:00 PM',
    });
    expect(createRes2.status).toBe(201);
    const meeting2 = createRes2.body.data.meeting;

    // Cannot mark pending meeting directly as completed
    const badComplete = await request(app)
      .patch(`/api/v1/meetings/${meeting1._id}/status`)
      .set('Cookie', ownerCookie)
      .send({ status: 'completed' });
    expect(badComplete.status).toBe(400);
    expect(badComplete.body.error.code).toBe('INVALID_MEETING_TRANSITION');

    // 7. Owner approves meeting 1 -> sends Customer approval email & blocks new public requests on that slot
    sentEmails = [];
    const approveRes = await request(app)
      .patch(`/api/v1/meetings/${meeting1._id}/status`)
      .set('Cookie', ownerCookie)
      .send({
        status: 'approved',
        ownerNotes: 'Welcome at main gate.',
      });
    expect(approveRes.status).toBe(200);
    expect(approveRes.body.data.meeting.status).toBe('approved');
    expect(approveRes.body.data.meeting.scheduledDate).toBe('2027-04-18');
    expect(approveRes.body.data.meeting.scheduledTimeSlot).toBe(
      '11:00 AM - 12:00 PM'
    );
    expect(sentEmails.length).toBe(1);
    expect(sentEmails[0].to).toBe('ananya@example.com');
    expect(sentEmails[0].subject).toContain('Meeting Approved');

    // New public submission on the approved slot is blocked with 409 MEETING_SLOT_CONFLICT
    const conflictPublic = await request(app).post('/api/v1/meetings').send({
      customerName: 'Third Visitor',
      phone: '9988776655',
      email: 'third@example.com',
      purpose: 'Venue Tour',
      preferredDate: '2027-04-18',
      preferredTimeSlot: '11:00 AM - 12:00 PM',
    });
    expect(conflictPublic.status).toBe(409);
    expect(conflictPublic.body.error.code).toBe('MEETING_SLOT_CONFLICT');

    // Available-slots endpoint reflects 11:00 AM - 12:00 PM as unavailable and 05:00 PM - 06:00 PM as available
    const slotsRes = await request(app).get(
      '/api/v1/meetings/available-slots?date=2027-04-18'
    );
    expect(slotsRes.status).toBe(200);
    const slotMap = Object.fromEntries(
      slotsRes.body.data.slots.map((s) => [s.slot, s.available])
    );
    expect(slotMap['11:00 AM - 12:00 PM']).toBe(false);
    expect(slotMap['05:00 PM - 06:00 PM']).toBe(true);

    // 8. Owner reschedules meeting 1 -> sends Customer + Owner reschedule emails
    sentEmails = [];
    const reschedRes = await request(app)
      .patch(`/api/v1/meetings/${meeting1._id}/status`)
      .set('Cookie', ownerCookie)
      .send({
        status: 'rescheduled',
        scheduledDate: '2027-04-18',
        scheduledTimeSlot: '05:00 PM - 06:00 PM',
        ownerNotes: 'Shifted to evening lighting walkthrough.',
      });
    expect(reschedRes.status).toBe(200);
    expect(sentEmails.length).toBe(2);
    expect(sentEmails.map((m) => m.to)).toEqual(
      expect.arrayContaining([
        'ananya@example.com',
        'concierge@viratpalace.test',
      ])
    );

    // 9. Owner rejects meeting 2 -> sends Customer rejection email
    sentEmails = [];
    const rejectRes = await request(app)
      .patch(`/api/v1/meetings/${meeting2._id}/status`)
      .set('Cookie', ownerCookie)
      .send({
        status: 'rejected',
        rejectionReason: 'Private wedding setup in progress on this afternoon.',
      });
    expect(rejectRes.status).toBe(200);
    expect(sentEmails.length).toBe(1);
    expect(sentEmails[0].to).toBe('karan@example.com');
    expect(sentEmails[0].html).toContain('Private wedding setup');

    // 10. Completed meeting cannot be transitioned again
    const completeRes = await request(app)
      .patch(`/api/v1/meetings/${meeting1._id}/status`)
      .set('Cookie', ownerCookie)
      .send({ status: 'completed' });
    expect(completeRes.status).toBe(200);

    const afterCompleteRes = await request(app)
      .patch(`/api/v1/meetings/${meeting1._id}/status`)
      .set('Cookie', ownerCookie)
      .send({ status: 'cancelled' });
    expect(afterCompleteRes.status).toBe(400);
    expect(afterCompleteRes.body.error.code).toBe('INVALID_MEETING_TRANSITION');
  });

  it('Sends booking hold, payment failure, confirmation, and cancellation emails while preventing duplicates on replay', async () => {
    // 1. Booking hold sends Customer + Owner emails (and escapes HTML in customer name)
    sentEmails = [];
    const holdRes = await request(app)
      .post('/api/v1/bookings/hold')
      .send({
        eventId,
        startDate: '2027-05-12',
        endDate: '2027-05-13',
        expectedGuests: 450,
        customer: {
          fullName: 'Siddharth <Royal> Singh',
          mobile: '9876512345',
          email: 'siddharth@example.com',
        },
        policyConsent: true,
      });
    expect(holdRes.status).toBe(201);
    const booking = holdRes.body.data.booking;
    expect(sentEmails.length).toBe(2);
    expect(sentEmails[0].html).toContain('&lt;Royal&gt;');
    expect(sentEmails[0].html).not.toContain('<Royal>');

    // 2. Create Razorpay order & record payment failure -> sends Customer + Owner payment failure emails
    const orderRes = await request(app)
      .post('/api/v1/payments/create-order')
      .send({
        bookingId: booking._id,
        bookingCode: booking.bookingCode,
      });
    expect(orderRes.status).toBe(201);
    const firstOrderId = orderRes.body.data.order.orderId;

    sentEmails = [];
    const failRes = await request(app)
      .post('/api/v1/payments/failure')
      .send({
        bookingId: booking._id,
        bookingCode: booking.bookingCode,
        razorpay_order_id: firstOrderId,
        razorpay_payment_id: 'pay_phase8_failed_01',
        action: 'failed',
        reason: 'Bank OTP authentication timed out',
      });
    expect(failRes.status).toBe(200);
    expect(sentEmails.length).toBe(2);
    expect(sentEmails.some((m) => m.to === 'siddharth@example.com')).toBe(true);
    expect(sentEmails.some((m) => m.to === 'concierge@viratpalace.test')).toBe(
      true
    );

    // 3. Retry order creation & verify captured payment -> sends Customer + Owner confirmation emails ONCE
    const retryOrderRes = await request(app)
      .post('/api/v1/payments/create-order')
      .send({
        bookingId: booking._id,
        bookingCode: booking.bookingCode,
      });
    expect(retryOrderRes.status).toBe(201);
    const orderId = retryOrderRes.body.data.order.orderId;
    const amountPaise = retryOrderRes.body.data.order.amountPaise;
    const paymentId = 'pay_phase8_captured_01';

    mockGatewayPayments.set(paymentId, {
      id: paymentId,
      order_id: orderId,
      amount: amountPaise,
      currency: 'INR',
      status: 'captured',
      method: 'upi',
    });

    const validSignature = computeRazorpayOrderPaymentHmac({
      orderId,
      paymentId,
      keySecret: MOCK_RZP_SECRET,
    });

    sentEmails = [];
    const verifyRes = await request(app)
      .post('/api/v1/payments/verify')
      .send({
        bookingId: booking._id,
        bookingCode: booking.bookingCode,
        razorpay_order_id: orderId,
        razorpay_payment_id: paymentId,
        razorpay_signature: validSignature,
      });
    expect(verifyRes.status).toBe(200);
    expect(verifyRes.body.data.booking.status).toBe('confirmed');
    expect(sentEmails.length).toBe(2);

    // 4. Replay /payments/verify AND replay payment.captured webhook -> ZERO duplicate confirmation emails!
    sentEmails = [];
    const replayVerify = await request(app)
      .post('/api/v1/payments/verify')
      .send({
        bookingId: booking._id,
        bookingCode: booking.bookingCode,
        razorpay_order_id: orderId,
        razorpay_payment_id: paymentId,
        razorpay_signature: validSignature,
      });
    expect(replayVerify.status).toBe(200);
    expect(replayVerify.body.data.alreadyVerified).toBe(true);

    const webhookBody = Buffer.from(
      JSON.stringify({
        event: 'payment.captured',
        payload: {
          payment: {
            entity: {
              id: paymentId,
              order_id: orderId,
              amount: amountPaise,
              currency: 'INR',
              status: 'captured',
              method: 'upi',
            },
          },
        },
      }),
      'utf8'
    );
    const webhookSig = computeRazorpayWebhookHmac({
      rawBodyBuffer: webhookBody,
      webhookSecret: MOCK_WEBHOOK_SECRET,
    });
    const webhookReplay = await handleRazorpayWebhook({
      rawBodyBuffer: webhookBody,
      signatureHeader: webhookSig,
      eventIdHeader: 'evt_phase8_replay_1',
      webhookSecretOverride: MOCK_WEBHOOK_SECRET,
    });
    expect(webhookReplay.received).toBe(true);
    expect(sentEmails.length).toBe(0);

    // 5. Owner cancels booking -> sends Customer cancellation email
    sentEmails = [];
    const cancelRes = await request(app)
      .patch(`/api/v1/bookings/${booking._id}/status`)
      .set('Cookie', ownerCookie)
      .send({
        status: 'cancelled',
        cancellationReason: 'Customer requested date postponement.',
      });
    expect(cancelRes.status).toBe(200);
    expect(sentEmails.length).toBe(1);
    expect(sentEmails[0].to).toBe('siddharth@example.com');
    expect(sentEmails[0].subject).toContain('Cancelled');
  });

  it('Guarantees SMTP outage resilience: email failure never fails or reverses booking holds, verified payments, or meeting requests', async () => {
    shouldFailSmtp = true;

    // 1. Booking hold succeeds (201) despite SMTP throwing ECONNREFUSED
    const holdRes = await request(app)
      .post('/api/v1/bookings/hold')
      .send({
        eventId,
        startDate: '2027-06-05',
        endDate: '2027-06-05',
        expectedGuests: 250,
        customer: {
          fullName: 'Meera Joshi',
          mobile: '9876599887',
          email: 'meera@example.com',
        },
        policyConsent: true,
      });
    expect(holdRes.status).toBe(201);
    const booking = holdRes.body.data.booking;

    // 2. Payment verification confirms booking (200) despite SMTP throwing ECONNREFUSED
    const orderRes = await request(app)
      .post('/api/v1/payments/create-order')
      .send({
        bookingId: booking._id,
        bookingCode: booking.bookingCode,
      });
    const { orderId, amountPaise } = orderRes.body.data.order;
    const paymentId = 'pay_phase8_resilient_01';

    mockGatewayPayments.set(paymentId, {
      id: paymentId,
      order_id: orderId,
      amount: amountPaise,
      currency: 'INR',
      status: 'captured',
      method: 'card',
    });

    const sig = computeRazorpayOrderPaymentHmac({
      orderId,
      paymentId,
      keySecret: MOCK_RZP_SECRET,
    });

    const verifyRes = await request(app)
      .post('/api/v1/payments/verify')
      .send({
        bookingId: booking._id,
        bookingCode: booking.bookingCode,
        razorpay_order_id: orderId,
        razorpay_payment_id: paymentId,
        razorpay_signature: sig,
      });
    expect(verifyRes.status).toBe(200);
    expect(verifyRes.body.data.booking.status).toBe('confirmed');

    const persistedBooking = await Booking.findById(booking._id).lean();
    expect(persistedBooking.status).toBe('confirmed');

    // 3. Public meeting request succeeds (201) despite SMTP throwing ECONNREFUSED
    const meetRes = await request(app).post('/api/v1/meetings').send({
      customerName: 'Meera Joshi',
      phone: '9876599887',
      email: 'meera@example.com',
      purpose: 'Venue Tour',
      preferredDate: '2027-06-01',
      preferredTimeSlot: '03:00 PM - 04:00 PM',
    });
    expect(meetRes.status).toBe(201);
    const persistedMeeting = await Meeting.findById(
      meetRes.body.data.meeting._id
    ).lean();
    expect(persistedMeeting.status).toBe('pending');

    // Verify no credentials leaked in audit logs
    const audits = await AuditLog.find().lean();
    const serializedAudits = JSON.stringify(audits);
    expect(serializedAudits).not.toContain(MOCK_RZP_SECRET);
  });
});
