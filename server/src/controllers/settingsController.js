import { Setting } from '../models/Setting.js';
import { asyncHandler } from '../middleware/errorMiddleware.js';
import { sendSuccess } from '../utils/apiResponse.js';
import {
  formatIstDateTime,
  getMaxAdvanceIstDate,
  getMinBookingIstDate,
} from '../utils/dateAndMoneyUtils.js';
import { getPublicRazorpayKeyId } from '../config/razorpay.js';
import { destroyCloudinaryAssetSafely } from '../services/cloudinaryService.js';
import { recordAudit } from '../services/auditService.js';

async function getOrCreateMainSettings() {
  let settings = await Setting.findOne({ key: 'main' });
  if (!settings) {
    settings = await Setting.create({ key: 'main' });
  }
  return settings;
}

export const getPublicSettings = asyncHandler(async (_req, res) => {
  const settings = await getOrCreateMainSettings();
  const minBookingNoticeDays = settings.bookingConfig?.minBookingNoticeDays ?? 10;
  const maxBookingAdvanceMonths =
    settings.bookingConfig?.maxBookingAdvanceMonths ?? 18;

  // Safe public projection — excludes any internal flags
  return sendSuccess(res, {
    message: 'Public venue settings retrieved.',
    data: {
      settings: {
        venueName: settings.venueName,
        tagline: settings.tagline,
        address: settings.address,
        contact: settings.contact,
        socialLinks: settings.socialLinks,
        ownerPublicProfile: settings.ownerPublicProfile,
        venueSpecs: settings.venueSpecs,
        bookingConfig: {
          advancePaymentType: settings.bookingConfig.advancePaymentType,
          advancePercentage: settings.bookingConfig.isAdvanceConfigured
            ? settings.bookingConfig.advancePercentage
            : null,
          advanceFixedAmountPaise: settings.bookingConfig.isAdvanceConfigured
            ? settings.bookingConfig.advanceFixedAmountPaise
            : null,
          isAdvanceConfigured: settings.bookingConfig.isAdvanceConfigured,
          taxPercentage: settings.bookingConfig.taxPercentage,
          bookingHoldMinutes: settings.bookingConfig.bookingHoldMinutes,
          minBookingNoticeDays,
          maxBookingAdvanceMonths,
          maxDaysPerBooking: settings.bookingConfig.maxDaysPerBooking,
          minOnlineBookingDate: getMinBookingIstDate(minBookingNoticeDays),
          maxOnlineBookingDate: getMaxAdvanceIstDate(maxBookingAdvanceMonths),
          isOnlinePaymentEnabled: Boolean(getPublicRazorpayKeyId()),
        },
        legalPolicies: settings.legalPolicies,
        updatedAtIst: formatIstDateTime(settings.updatedAt),
      },
    },
  });
});

export const getAdminSettings = asyncHandler(async (_req, res) => {
  const settings = await getOrCreateMainSettings();
  if (settings.bookingConfig && settings.bookingConfig.minBookingNoticeDays === undefined) {
    settings.bookingConfig.minBookingNoticeDays = 10;
  }
  return sendSuccess(res, {
    message: 'Complete venue settings retrieved.',
    data: { settings },
  });
});

export const updateAdminSettings = asyncHandler(async (req, res) => {
  const settings = await getOrCreateMainSettings();
  const payload = req.body;
  const previousOwnerPhotoPublicId =
    settings.ownerPublicProfile?.photoPublicId || null;

  if (payload.venueName !== undefined) settings.venueName = payload.venueName;
  if (payload.tagline !== undefined) settings.tagline = payload.tagline;

  const nestedGroups = [
    'address',
    'contact',
    'socialLinks',
    'ownerPublicProfile',
    'venueSpecs',
    'bookingConfig',
  ];

  for (const group of nestedGroups) {
    if (payload[group]) {
      const groupPatch = { ...payload[group] };
      if (group === 'contact' && Array.isArray(groupPatch.meetingTimeSlots)) {
        groupPatch.meetingTimeSlots = [
          ...new Set(
            groupPatch.meetingTimeSlots
              .map((slot) => String(slot || '').trim())
              .filter(Boolean)
          ),
        ];
      }
      if (!settings[group]) {
        settings[group] = {};
      }
      for (const [key, val] of Object.entries(groupPatch)) {
        if (val !== undefined) {
          settings[group][key] = val;
        }
      }
      if (group === 'contact' && Array.isArray(groupPatch.meetingTimeSlots)) {
        settings.markModified('contact.meetingTimeSlots');
      }
      settings.markModified(group);
    }
  }

  if (payload.legalPolicies) {
    for (const polKey of [
      'privacyPolicy',
      'termsAndConditions',
      'cancellationPolicy',
    ]) {
      if (payload.legalPolicies[polKey]) {
        const nextContent = payload.legalPolicies[polKey].content ?? null;
        const prevContent = settings.legalPolicies?.[polKey]?.content ?? null;
        const prevUpdatedAt = settings.legalPolicies?.[polKey]?.updatedAt || null;
        settings.legalPolicies[polKey] = {
          content: nextContent,
          updatedAt:
            nextContent !== prevContent
              ? new Date()
              : prevUpdatedAt,
        };
      }
    }
    settings.markModified('legalPolicies');
  }

  await settings.save();

  const currentOwnerPhotoPublicId =
    settings.ownerPublicProfile?.photoPublicId || null;
  if (
    previousOwnerPhotoPublicId &&
    previousOwnerPhotoPublicId !== currentOwnerPhotoPublicId
  ) {
    await destroyCloudinaryAssetSafely(previousOwnerPhotoPublicId);
  }

  await recordAudit({
    req,
    action: 'SETTINGS_UPDATED',
    entityType: 'settings',
    entityId: settings._id,
    summary: 'Owner updated website and venue configuration settings.',
    metadata: { updatedSections: Object.keys(payload) },
  });

  return sendSuccess(res, {
    message: 'Venue settings updated.',
    data: { settings },
  });
});
