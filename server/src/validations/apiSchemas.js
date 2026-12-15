import { z } from 'zod';
import { GALLERY_CATEGORIES } from '../models/Gallery.js';
import {
  AMENITY_AVAILABILITY_STATUSES,
  AMENITY_CATEGORIES,
  AMENITY_CHARGE_TYPES,
} from '../models/Amenity.js';
import {
  PRICING_ADJUSTMENT_TYPES,
  PRICING_RULE_TYPES,
} from '../models/PricingRule.js';
import { MEETING_PURPOSES, MEETING_STATUSES } from '../models/Meeting.js';
import { BOOKING_STATUSES } from '../models/Booking.js';
import { PAYMENT_STATUSES } from '../models/Payment.js';
import {
  isValidIsoDateString,
  normalizeIndianMobile,
} from '../utils/dateAndMoneyUtils.js';

export const indianMobileString = z
  .string()
  .trim()
  .refine(
    (val) => /^[6-9]\d{9}$/.test(normalizeIndianMobile(val)),
    'Must be a valid 10-digit Indian mobile number.'
  );

export const objectIdString = z
  .string()
  .regex(/^[0-9a-fA-F]{24}$/, 'Invalid MongoDB ObjectId.');

export const isoDateString = z
  .string()
  .refine(isValidIsoDateString, 'Must be a valid YYYY-MM-DD calendar date.');

export const nonNegativePaise = z
  .number()
  .int('Monetary values must be stored as integer paise.')
  .min(0, 'Amount in paise cannot be negative.');

function isSafeHttpUrl(value) {
  try {
    const parsed = new URL(value);
    return (
      (parsed.protocol === 'http:' || parsed.protocol === 'https:') &&
      Boolean(parsed.hostname)
    );
  } catch {
    return false;
  }
}

export function optionalSafeHttpUrl(maxLength = 600) {
  return z
    .string()
    .trim()
    .max(maxLength)
    .nullable()
    .optional()
    .refine(
      (val) => val === null || val === undefined || val === '' || isSafeHttpUrl(val),
      'Must be a valid http:// or https:// URL.'
    );
}

export const objectIdParamsSchema = z.object({
  id: objectIdString,
});

// Auth
export const loginBodySchema = z.object({
  email: z.string().trim().email('Valid owner email is required.').max(150),
  password: z.string().min(1, 'Password is required.').max(200),
});

// Events
export const eventCreateBodySchema = z.object({
  name: z.string().trim().min(2).max(100),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9-]+$/, 'Slug must contain lowercase letters, numbers, or hyphens.')
    .max(100),
  eyebrow: z.string().trim().max(100).nullable().optional(),
  description: z.string().trim().min(5).max(1000),
  highlights: z.array(z.string().trim().max(200)).max(10).optional(),
  basePricePaise: nonNegativePaise.nullable().optional(),
  isPriceConfigured: z.boolean().optional(),
  defaultCapacity: z.number().int().min(1).nullable().optional(),
  coverImageUrl: z.string().trim().max(500).nullable().optional(),
  coverImagePublicId: z.string().trim().max(250).nullable().optional(),
  displayOrder: z.number().int().optional(),
  isActive: z.boolean().optional(),
});

export const eventUpdateBodySchema = eventCreateBodySchema.partial();

// Gallery
export const galleryQuerySchema = z.object({
  category: z.enum(GALLERY_CATEGORIES).optional(),
  featured: z.enum(['true', 'false']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(24),
});

export const galleryCreateBodySchema = z.object({
  title: z.string().trim().min(2).max(120),
  caption: z.string().trim().max(300).optional(),
  altText: z.string().trim().max(150).optional(),
  category: z.enum(GALLERY_CATEGORIES),
  imageUrl: z.string().trim().min(1).max(600),
  publicId: z.string().trim().max(250).nullable().optional(),
  isFeatured: z.boolean().optional(),
  displayOrder: z.number().int().optional(),
  isActive: z.boolean().optional(),
});

export const galleryUpdateBodySchema = galleryCreateBodySchema.partial();

// Amenities
export const amenityQuerySchema = z.object({
  category: z.enum(AMENITY_CATEGORIES).optional(),
  selectableOnly: z.enum(['true', 'false']).optional(),
});

export const amenityCreateBodySchema = z.object({
  name: z.string().trim().min(2).max(120),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9-]+$/)
    .max(120),
  category: z.enum(AMENITY_CATEGORIES),
  description: z.string().trim().min(5).max(1000),
  quantity: z.number().int().min(0).nullable().optional(),
  unitLabel: z.string().trim().max(40).optional(),
  imageUrls: z.array(z.string().trim().max(600)).max(10).optional(),
  imageAssets: z
    .array(
      z.object({
        url: z.string().trim().min(1).max(600),
        publicId: z.string().trim().max(250).nullable().optional(),
      })
    )
    .max(10)
    .optional(),
  availabilityStatus: z.enum(AMENITY_AVAILABILITY_STATUSES).optional(),
  chargeType: z.enum(AMENITY_CHARGE_TYPES).optional(),
  additionalChargePaise: nonNegativePaise.nullable().optional(),
  isChargeConfigured: z.boolean().optional(),
  isSelectableInBooking: z.boolean().optional(),
  displayOrder: z.number().int().optional(),
  isActive: z.boolean().optional(),
});

export const amenityUpdateBodySchema = amenityCreateBodySchema.partial();

// Pricing Rules & Calculation
export const pricingRuleCreateBodySchema = z
  .object({
    name: z.string().trim().min(2).max(120),
    ruleType: z.enum(PRICING_RULE_TYPES),
    eventIds: z.array(objectIdString).optional(),
    adjustmentType: z.enum(PRICING_ADJUSTMENT_TYPES),
    value: z.number().min(0),
    daysOfWeek: z.array(z.number().int().min(0).max(6)).optional(),
    startDate: isoDateString.nullable().optional(),
    endDate: isoDateString.nullable().optional(),
    minDays: z.number().int().min(1).optional(),
    priority: z.number().int().optional(),
    isStackable: z.boolean().optional(),
    isPubliclyVisible: z.boolean().optional(),
    isActive: z.boolean().optional(),
  })
  .superRefine((val, ctx) => {
    if (val.adjustmentType.startsWith('fixed_') && !Number.isInteger(val.value)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['value'],
        message: 'Fixed pricing adjustments must be integer paise.',
      });
    }
    if (val.adjustmentType.startsWith('percentage_') && val.value > 100) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['value'],
        message: 'Percentage pricing adjustments cannot exceed 100%.',
      });
    }
    if (val.startDate && val.endDate && val.endDate < val.startDate) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['endDate'],
        message: 'endDate must be on or after startDate.',
      });
    }
  });

export const pricingRuleUpdateBodySchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  ruleType: z.enum(PRICING_RULE_TYPES).optional(),
  eventIds: z.array(objectIdString).optional(),
  adjustmentType: z.enum(PRICING_ADJUSTMENT_TYPES).optional(),
  value: z.number().min(0).optional(),
  daysOfWeek: z.array(z.number().int().min(0).max(6)).optional(),
  startDate: isoDateString.nullable().optional(),
  endDate: isoDateString.nullable().optional(),
  minDays: z.number().int().min(1).optional(),
  priority: z.number().int().optional(),
  isStackable: z.boolean().optional(),
  isPubliclyVisible: z.boolean().optional(),
  isActive: z.boolean().optional(),
});

export const pricingCalculateBodySchema = z
  .object({
    eventId: objectIdString,
    startDate: isoDateString,
    endDate: isoDateString,
    selectedAmenities: z
      .array(
        z.object({
          amenityId: objectIdString,
          quantity: z.number().int().min(1).default(1),
        })
      )
      .max(20)
      .optional(),
  })
  .refine((d) => d.endDate >= d.startDate, {
    message: 'endDate must be on or after startDate.',
    path: ['endDate'],
  });

// Availability
export const availabilityMonthQuerySchema = z.object({
  month: z
    .string()
    .regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'month must be formatted as YYYY-MM.')
    .optional(),
  startDate: isoDateString.optional(),
  endDate: isoDateString.optional(),
});

export const availabilityCheckQuerySchema = z
  .object({
    startDate: isoDateString,
    endDate: isoDateString,
  })
  .refine((d) => d.endDate >= d.startDate, {
    message: 'endDate must be on or after startDate.',
    path: ['endDate'],
  });

export const availabilityBlockBodySchema = z.object({
  dates: z.array(isoDateString).min(1).max(60),
  reason: z.string().trim().max(300).optional(),
});

export const availabilityUnblockBodySchema = z.object({
  dates: z.array(isoDateString).min(1).max(60),
});

// Bookings (Customer hold, status lookup & Owner management)
export const bookingCodeParamsSchema = z.object({
  bookingCode: z
    .string()
    .trim()
    .min(5)
    .max(32)
    .regex(/^VP-\d{4}-[A-Z0-9]+$/i, 'Invalid booking reference code format.'),
});

export const bookingHoldCreateBodySchema = z
  .object({
    eventId: objectIdString,
    startDate: isoDateString,
    endDate: isoDateString,
    expectedGuests: z.coerce.number().int().min(1).max(10000),
    customer: z.object({
      fullName: z.string().trim().min(2).max(100),
      mobile: indianMobileString,
      email: z.string().trim().email().max(150),
    }),
    selectedAmenities: z
      .array(
        z.object({
          amenityId: objectIdString,
          quantity: z.number().int().min(1).max(5000).default(1),
        })
      )
      .max(20)
      .optional(),
    additionalRequirements: z.string().trim().max(1000).optional(),
    customerMessage: z.string().trim().max(1000).optional(),
    policyConsent: z.literal(true, {
      errorMap: () => ({
        message:
          'You must accept the venue Terms & Cancellation Policy before reserving dates.',
      }),
    }),
  })
  .refine((d) => d.endDate >= d.startDate, {
    message: 'endDate must be on or after startDate.',
    path: ['endDate'],
  });

export const bookingManualCreateBodySchema = z
  .object({
    eventId: objectIdString,
    startDate: isoDateString,
    endDate: isoDateString,
    expectedGuests: z.coerce.number().int().min(1).max(10000),
    customer: z.object({
      fullName: z.string().trim().min(2).max(100),
      mobile: indianMobileString,
      email: z.string().trim().email().max(150),
    }),
    selectedAmenities: z
      .array(
        z.object({
          amenityId: objectIdString,
          quantity: z.number().int().min(1).max(5000).default(1),
        })
      )
      .max(20)
      .optional(),
    additionalRequirements: z.string().trim().max(1000).optional(),
    customTotalAmountPaise: nonNegativePaise.nullable().optional(),
    customQuotationNote: z.string().trim().max(500).nullable().optional(),
    advanceAmountPaise: nonNegativePaise.nullable().optional(),
    amountPaidPaise: nonNegativePaise.optional(),
    status: z.enum(['confirmed', 'pending_hold']).default('confirmed'),
    ownerNotes: z.string().trim().max(1000).nullable().optional(),
  })
  .refine((d) => d.endDate >= d.startDate, {
    message: 'endDate must be on or after startDate.',
    path: ['endDate'],
  });

export const bookingStatusUpdateBodySchema = z.object({
  status: z.enum(['confirmed', 'rejected', 'cancelled', 'completed']),
  amountPaidPaise: nonNegativePaise.nullable().optional(),
  rejectionReason: z.string().trim().max(500).optional(),
  cancellationReason: z.string().trim().max(500).optional(),
  ownerNotes: z.string().trim().max(1000).nullable().optional(),
});

export const bookingListQuerySchema = z.object({
  status: z.enum(BOOKING_STATUSES).optional(),
  eventId: objectIdString.optional(),
  search: z.string().trim().max(120).optional(),
  startDate: isoDateString.optional(),
  endDate: isoDateString.optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

// Payments (Razorpay Test Mode order creation, verification, failure & admin ledger)
export const paymentCreateOrderBodySchema = z
  .object({
    bookingId: objectIdString,
    bookingCode: z
      .string()
      .trim()
      .min(5)
      .max(32)
      .regex(/^VP-\d{4}-[A-Z0-9]+$/i, 'Invalid booking reference code format.'),
  })
  .strict();

export const paymentVerifyBodySchema = z
  .object({
    bookingId: objectIdString,
    bookingCode: z
      .string()
      .trim()
      .min(5)
      .max(32)
      .regex(/^VP-\d{4}-[A-Z0-9]+$/i, 'Invalid booking reference code format.'),
    razorpay_order_id: z.string().trim().min(5).max(120),
    razorpay_payment_id: z.string().trim().min(5).max(120),
    razorpay_signature: z.string().trim().min(16).max(256),
  })
  .strict();

export const paymentFailureBodySchema = z
  .object({
    bookingId: objectIdString,
    bookingCode: z
      .string()
      .trim()
      .min(5)
      .max(32)
      .regex(/^VP-\d{4}-[A-Z0-9]+$/i, 'Invalid booking reference code format.'),
    razorpay_order_id: z.string().trim().min(5).max(120),
    razorpay_payment_id: z.string().trim().max(120).nullable().optional(),
    action: z.enum(['failed', 'cancelled']).default('failed'),
    reason: z.string().trim().max(500).optional(),
  })
  .strict();

export const paymentListQuerySchema = z.object({
  bookingId: objectIdString.optional(),
  status: z.enum(PAYMENT_STATUSES).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

// Meetings
export const meetingSlotsQuerySchema = z.object({
  date: isoDateString,
});

export const meetingCreateBodySchema = z.object({
  customerName: z.string().trim().min(2).max(100),
  phone: indianMobileString,
  email: z.string().trim().email().max(150),
  purpose: z
    .string()
    .trim()
    .transform((v) =>
      v === 'Payment / Planning' ? 'Payment/Planning' : v
    )
    .pipe(z.enum(MEETING_PURPOSES)),
  preferredDate: isoDateString,
  preferredTimeSlot: z.string().trim().min(1).max(80),
  message: z.string().trim().max(1000).optional(),
});

export const meetingListQuerySchema = z.object({
  status: z.enum(MEETING_STATUSES).optional(),
  date: isoDateString.optional(),
  search: z.string().trim().max(120).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const meetingStatusUpdateBodySchema = z
  .object({
    status: z.enum([
      'approved',
      'rejected',
      'rescheduled',
      'cancelled',
      'completed',
    ]),
    scheduledDate: isoDateString.optional(),
    scheduledTimeSlot: z.string().trim().min(1).max(80).optional(),
    rejectionReason: z.string().trim().max(500).optional(),
    ownerNotes: z.string().trim().max(1000).optional(),
  })
  .superRefine((val, ctx) => {
    if (val.status === 'rescheduled') {
      if (!val.scheduledDate) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['scheduledDate'],
          message: 'scheduledDate is required when rescheduling a meeting.',
        });
      }
      if (!val.scheduledTimeSlot) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['scheduledTimeSlot'],
          message: 'scheduledTimeSlot is required when rescheduling a meeting.',
        });
      }
    }
  });

// Admin Customer Directory
export const customerListQuerySchema = z.object({
  search: z.string().trim().max(120).optional(),
  source: z.enum(['all', 'bookings', 'meetings']).default('all'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

// Settings
export const settingsUpdateBodySchema = z.object({
  venueName: z.string().trim().min(2).max(120).optional(),
  tagline: z.string().trim().max(250).optional(),
  address: z
    .object({
      streetLandmark: z.string().trim().max(250).nullable().optional(),
      locality: z.string().trim().max(120).optional(),
      city: z.string().trim().max(120).optional(),
      state: z.string().trim().max(120).optional(),
      country: z.string().trim().max(120).optional(),
      pinCode: z.string().trim().max(20).nullable().optional(),
      googleMapsEmbedUrl: optionalSafeHttpUrl(1000),
      googleMapsLink: optionalSafeHttpUrl(600),
    })
    .optional(),
  contact: z
    .object({
      phone: z.string().trim().max(30).nullable().optional(),
      whatsapp: z.string().trim().max(30).nullable().optional(),
      email: z.string().trim().email().max(150).nullable().optional(),
      visitingHours: z.string().trim().max(150).nullable().optional(),
      meetingTimeSlots: z.array(z.string().trim().max(80)).max(24).optional(),
    })
    .optional(),
  socialLinks: z
    .object({
      instagram: optionalSafeHttpUrl(300),
      facebook: optionalSafeHttpUrl(300),
      youtube: optionalSafeHttpUrl(300),
    })
    .optional(),
  ownerPublicProfile: z
    .object({
      name: z.string().trim().max(120).nullable().optional(),
      designation: z.string().trim().max(120).optional(),
      bio: z.string().trim().max(3000).nullable().optional(),
      photoUrl: z.string().trim().max(600).nullable().optional(),
      photoPublicId: z.string().trim().max(250).nullable().optional(),
    })
    .optional(),
  venueSpecs: z
    .object({
      aboutStory: z.string().trim().max(5000).nullable().optional(),
      hallCapacity: z.string().trim().max(100).nullable().optional(),
      lawnCapacity: z.string().trim().max(100).nullable().optional(),
      totalArea: z.string().trim().max(100).nullable().optional(),
      totalRooms: z.string().trim().max(100).nullable().optional(),
      parkingCapacity: z.string().trim().max(100).nullable().optional(),
    })
    .optional(),
  bookingConfig: z
    .object({
      advancePaymentType: z.enum(['percentage', 'fixed']).optional(),
      advancePercentage: z.number().min(0).max(100).nullable().optional(),
      advanceFixedAmountPaise: nonNegativePaise.nullable().optional(),
      isAdvanceConfigured: z.boolean().optional(),
      taxPercentage: z.number().min(0).max(100).optional(),
      bookingHoldMinutes: z.number().int().min(5).max(60).optional(),
      minBookingNoticeDays: z.number().int().min(0).max(365).optional(),
      maxBookingAdvanceMonths: z.number().int().min(1).max(36).optional(),
      maxDaysPerBooking: z.number().int().min(1).max(30).optional(),
    })
    .optional(),
  legalPolicies: z
    .object({
      privacyPolicy: z.object({ content: z.string().max(30000).nullable() }).optional(),
      termsAndConditions: z
        .object({ content: z.string().max(30000).nullable() })
        .optional(),
      cancellationPolicy: z
        .object({ content: z.string().max(30000).nullable() })
        .optional(),
    })
    .optional(),
});
