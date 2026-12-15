import path from 'node:path';
import { pathToFileURL } from 'node:url';
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { connectDB } from '../config/db.js';
import { logger } from '../config/logger.js';
import { User } from '../models/User.js';
import { Event } from '../models/Event.js';
import { Amenity } from '../models/Amenity.js';
import { Setting } from '../models/Setting.js';

const DEFAULT_EVENT_SHELLS = [
  {
    name: 'Marriage',
    slug: 'marriage',
    eyebrow: 'Signature Full-Estate Celebration',
    description:
      'Single-day or multi-day wedding celebrations combining the outdoor lawn, indoor banquet hall, courtyard rituals, and guest rooms.',
    displayOrder: 1,
  },
  {
    name: 'Engagement',
    slug: 'engagement',
    eyebrow: 'Pre-Wedding Milestone',
    description:
      'Graceful indoor hall or evening lawn engagement ceremonies with stage backdrop, sofa seating, and family dining.',
    displayOrder: 2,
  },
  {
    name: 'Ring Ceremony',
    slug: 'ring-ceremony',
    eyebrow: 'Intimate & Regal',
    description:
      'Refined ring exchange gatherings featuring elevated floral stage presentation and warm hospitality.',
    displayOrder: 3,
  },
  {
    name: 'Anniversary',
    slug: 'anniversary',
    eyebrow: 'Family Tribute',
    description:
      'Celebrate silver and golden wedding anniversaries with multi-generational comfort and formal dining setups.',
    displayOrder: 4,
  },
  {
    name: 'Birthday',
    slug: 'birthday',
    eyebrow: 'Joyful Gatherings',
    description:
      'First birthdays, milestone celebrations, and family get-togethers hosted in a private venue environment.',
    displayOrder: 5,
  },
  {
    name: 'Corporate Events',
    slug: 'corporate-events',
    eyebrow: 'Conferences & Formal Dinners',
    description:
      'Dignified venue setting in Shikohabad for institutional seminars, dealer meets, annual dinners, and award functions.',
    displayOrder: 6,
  },
  {
    name: 'Family Functions',
    slug: 'family-functions',
    eyebrow: 'Traditions & Rituals',
    description:
      'Ideal for mundan, tilak, baby showers, festive reunions, and sacred family ceremonies.',
    displayOrder: 7,
  },
  {
    name: 'Other Events',
    slug: 'other-events',
    eyebrow: 'Bespoke Celebrations',
    description:
      'Custom community gatherings, cultural showcases, or multi-event celebrations tailored directly with the owner.',
    displayOrder: 8,
  },
];

const DEFAULT_AMENITY_SHELLS = [
  {
    name: 'AC Guest Rooms & Family Suites',
    slug: 'ac-guest-rooms',
    category: 'Rooms',
    description:
      'Private on-site rooms with attached washrooms for visiting relatives and elders.',
    isSelectableInBooking: true,
    displayOrder: 1,
  },
  {
    name: 'Royal Stage & Lounge Sofas',
    slug: 'royal-stage-sofas',
    category: 'Sofas',
    description:
      'Upholstered ceremonial stage sofas and family lounge seating sets.',
    isSelectableInBooking: true,
    displayOrder: 2,
  },
  {
    name: 'Banquet & Lawn Guest Chairs',
    slug: 'banquet-guest-chairs',
    category: 'Chairs',
    description:
      'Uniform banquet seating for indoor ceremonies and outdoor lawn receptions.',
    isSelectableInBooking: true,
    displayOrder: 3,
  },
  {
    name: 'Dining & Buffet Service Tables',
    slug: 'dining-buffet-tables',
    category: 'Tables',
    description:
      'Round dining tables and buffet counters configured for catering service.',
    isSelectableInBooking: true,
    displayOrder: 4,
  },
  {
    name: 'Extra Guest Mattresses',
    slug: 'extra-guest-mattresses',
    category: 'Mattresses',
    description:
      'Clean bedding mattresses available for multi-day family wedding stays.',
    isSelectableInBooking: true,
    displayOrder: 5,
  },
  {
    name: 'Fresh Blankets & Winter Bedding',
    slug: 'fresh-blankets',
    category: 'Blankets',
    description:
      'Warm blankets and clean bedding linen stocked for overnight winter events.',
    isSelectableInBooking: true,
    displayOrder: 6,
  },
  {
    name: 'Commercial Catering Kitchen & Equipment',
    slug: 'catering-kitchen-equipment',
    category: 'Kitchen Equipment',
    description:
      'Dedicated culinary preparation zone with water supply and kitchen equipment options.',
    isSelectableInBooking: true,
    displayOrder: 7,
  },
  {
    name: 'Air Conditioning, Fans & Power Support',
    slug: 'ac-fans-power',
    category: 'AC and Fans',
    description:
      'Hall climate control, room air conditioning, ceiling fans, and power backup support.',
    isSelectableInBooking: true,
    displayOrder: 8,
  },
  {
    name: 'On-Site Guest Vehicle Parking',
    slug: 'guest-vehicle-parking',
    category: 'Parking',
    description:
      'Dedicated parking space at Virat Palace in Yaduvansh Nagar, Shikohabad.',
    isSelectableInBooking: false,
    displayOrder: 9,
  },
  {
    name: 'Courtyard, Lawn & Stage Utilities',
    slug: 'courtyard-lawn-stage-utilities',
    category: 'Other facilities',
    description:
      'Access to the landscaped garden, arched courtyard, lighting points, and washrooms.',
    isSelectableInBooking: false,
    displayOrder: 10,
  },
];

export async function runInitialSeed() {
  if (!env.MONGO_URI) {
    throw new Error('MONGO_URI must be configured in .env before running seed.');
  }

  await connectDB();

  // 1. Singleton Settings (unconfigured prices/contacts stay null)
  await Setting.findOneAndUpdate(
    { key: 'main' },
    { $setOnInsert: { key: 'main' } },
    { upsert: true, new: true }
  );

  // 2. Unpriced Event Shells (never hardcode business prices)
  for (const evt of DEFAULT_EVENT_SHELLS) {
    await Event.findOneAndUpdate(
      { slug: evt.slug },
      {
        $setOnInsert: {
          ...evt,
          basePricePaise: null,
          isPriceConfigured: false,
        },
      },
      { upsert: true }
    );
  }

  // 3. Unpriced Facility Shells
  for (const fac of DEFAULT_AMENITY_SHELLS) {
    await Amenity.findOneAndUpdate(
      { slug: fac.slug },
      {
        $setOnInsert: {
          ...fac,
          quantity: null,
          additionalChargePaise: null,
          isChargeConfigured: false,
        },
      },
      { upsert: true }
    );
  }

  // 4. Optional Owner Provisioning (NEVER seeds a default production password)
  const cleanEmail = env.SEED_OWNER_EMAIL.trim().toLowerCase();
  const cleanName = env.SEED_OWNER_NAME.trim();
  const rawPassword = env.SEED_OWNER_PASSWORD;

  if (cleanEmail && rawPassword) {
    if (rawPassword.length < 10) {
      throw new Error(
        'SEED_OWNER_PASSWORD must be at least 10 characters long.'
      );
    }

    const existingOwner = await User.findOne({
      $or: [{ email: cleanEmail }, { role: 'owner' }],
    });

    if (!existingOwner) {
      const passwordHash = await User.hashPassword(rawPassword);
      await User.create({
        name: cleanName || 'Virat Palace Owner',
        email: cleanEmail,
        passwordHash,
        role: 'owner',
      });
      logger.info(
        { role: 'owner', status: 'created' },
        'Seeded initial owner account in MongoDB.'
      );
    } else {
      logger.info(
        { role: 'owner', status: 'already_exists' },
        'An owner account already exists in MongoDB; left unchanged.'
      );
    }
  } else {
    logger.info(
      'SEED_OWNER_EMAIL / SEED_OWNER_PASSWORD not provided; skipped owner user creation.'
    );
  }
}

const isDirectExecution =
  Boolean(process.argv[1]) &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isDirectExecution) {
  runInitialSeed()
    .then(async () => {
      logger.info('Initial seed completed.');
      await mongoose.connection.close();
      process.exit(0);
    })
    .catch(async (err) => {
      logger.error(
        { errorName: err?.name, message: err?.message },
        'Initial seed failed'
      );
      if (mongoose.connection.readyState !== 0) {
        await mongoose.connection.close();
      }
      process.exit(1);
    });
}
