import { Setting } from '../models/Setting.js';
import { asyncHandler } from '../middleware/errorMiddleware.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { formatIstDateTime } from '../utils/dateAndMoneyUtils.js';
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
          maxBookingAdvanceMonths: settings.bookingConfig.maxBookingAdvanceMonths,
          maxDaysPerBooking: settings.bookingConfig.maxDaysPerBooking,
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
      Object.assign(settings[group], payload[group]);
    }
  }

  if (payload.legalPolicies) {
    for (const polKey of [
      'privacyPolicy',
      'termsAndConditions',
      'cancellationPolicy',
    ]) {
      if (payload.legalPolicies[polKey]) {
        settings.legalPolicies[polKey] = {
          content: payload.legalPolicies[polKey].content,
          updatedAt: new Date(),
        };
      }
    }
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
