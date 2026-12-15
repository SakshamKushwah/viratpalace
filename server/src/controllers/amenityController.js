import { Amenity } from '../models/Amenity.js';
import { AppError, asyncHandler } from '../middleware/errorMiddleware.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { paiseToRupees } from '../utils/dateAndMoneyUtils.js';
import { recordAudit } from '../services/auditService.js';
import { destroyCloudinaryAssetSafely } from '../services/cloudinaryService.js';

function formatPublicAmenity(doc) {
  return {
    id: doc._id,
    name: doc.name,
    slug: doc.slug,
    category: doc.category,
    description: doc.description,
    quantity: doc.quantity,
    unitLabel: doc.unitLabel,
    imageUrls: doc.imageUrls,
    availabilityStatus: doc.availabilityStatus,
    chargeType: doc.chargeType,
    isChargeConfigured: doc.isChargeConfigured,
    additionalChargePaise: doc.isChargeConfigured
      ? doc.additionalChargePaise
      : null,
    additionalChargeRupees: doc.isChargeConfigured
      ? paiseToRupees(doc.additionalChargePaise)
      : null,
    isSelectableInBooking: doc.isSelectableInBooking,
    displayOrder: doc.displayOrder,
  };
}

export const listPublicAmenities = asyncHandler(async (req, res) => {
  const { category, selectableOnly } = req.query;
  const filter = { isActive: true };
  if (category) filter.category = category;
  if (selectableOnly === 'true') filter.isSelectableInBooking = true;

  const amenities = await Amenity.find(filter).sort({
    displayOrder: 1,
    name: 1,
  });

  return sendSuccess(res, {
    message: 'Active facilities and amenities retrieved.',
    data: {
      amenities: amenities.map(formatPublicAmenity),
    },
  });
});

export const listAdminAmenities = asyncHandler(async (_req, res) => {
  const amenities = await Amenity.find().sort({ displayOrder: 1, name: 1 });
  return sendSuccess(res, {
    message: 'All facilities and amenities retrieved.',
    data: { amenities },
  });
});

export const createAmenity = asyncHandler(async (req, res) => {
  const payload = { ...req.body };
  if (
    payload.additionalChargePaise !== undefined &&
    payload.additionalChargePaise !== null
  ) {
    payload.isChargeConfigured = payload.isChargeConfigured ?? true;
  }
  if (Array.isArray(payload.imageAssets) && !payload.imageUrls) {
    payload.imageUrls = payload.imageAssets.map((a) => a.url).filter(Boolean);
  }

  const created = await Amenity.create(payload);

  await recordAudit({
    req,
    action: 'AMENITY_CREATED',
    entityType: 'amenity',
    entityId: created._id,
    summary: `Created facility "${created.name}" (${created.category}).`,
  });

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Facility created.',
    data: { amenity: created },
  });
});

export const updateAmenity = asyncHandler(async (req, res) => {
  const existing = await Amenity.findById(req.params.id);
  if (!existing) {
    throw new AppError('Facility not found.', 404, 'AMENITY_NOT_FOUND');
  }

  const previousPublicIds = (existing.imageAssets || [])
    .map((a) => a.publicId)
    .filter(Boolean);

  const updates = { ...req.body };
  if (updates.additionalChargePaise === null) {
    updates.isChargeConfigured = false;
  }
  if (Array.isArray(updates.imageAssets) && updates.imageUrls === undefined) {
    updates.imageUrls = updates.imageAssets.map((a) => a.url).filter(Boolean);
  }

  Object.assign(existing, updates);
  await existing.save();

  const keptPublicIds = new Set(
    (existing.imageAssets || []).map((a) => a.publicId).filter(Boolean)
  );
  for (const oldId of previousPublicIds) {
    if (!keptPublicIds.has(oldId)) {
      await destroyCloudinaryAssetSafely(oldId);
    }
  }

  await recordAudit({
    req,
    action: 'AMENITY_UPDATED',
    entityType: 'amenity',
    entityId: existing._id,
    summary: `Updated facility "${existing.name}".`,
  });

  return sendSuccess(res, {
    message: 'Facility updated.',
    data: { amenity: existing },
  });
});

export const deleteAmenity = asyncHandler(async (req, res) => {
  const deleted = await Amenity.findByIdAndDelete(req.params.id);
  if (!deleted) {
    throw new AppError('Facility not found.', 404, 'AMENITY_NOT_FOUND');
  }

  for (const asset of deleted.imageAssets || []) {
    if (asset.publicId) {
      await destroyCloudinaryAssetSafely(asset.publicId);
    }
  }

  await recordAudit({
    req,
    action: 'AMENITY_DELETED',
    entityType: 'amenity',
    entityId: req.params.id,
    summary: `Deleted facility "${deleted.name}".`,
  });

  return sendSuccess(res, {
    message: 'Facility deleted.',
  });
});
