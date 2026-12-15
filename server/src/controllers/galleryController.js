import { Gallery } from '../models/Gallery.js';
import { AppError, asyncHandler } from '../middleware/errorMiddleware.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { recordAudit } from '../services/auditService.js';
import { destroyCloudinaryAssetSafely } from '../services/cloudinaryService.js';

export const listPublicGallery = asyncHandler(async (req, res) => {
  const { category, featured, page, limit } = req.query;
  const filter = { isActive: true };
  if (category) filter.category = category;
  if (featured !== undefined) filter.isFeatured = featured === 'true';

  const skip = (page - 1) * limit;
  const [items, total] = await Promise.all([
    Gallery.find(filter)
      .select('title caption altText category imageUrl isFeatured displayOrder')
      .sort({ displayOrder: 1, createdAt: -1 })
      .skip(skip)
      .limit(limit),
    Gallery.countDocuments(filter),
  ]);

  return sendSuccess(res, {
    message: 'Gallery items retrieved.',
    data: { items },
    meta: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  });
});

export const listAdminGallery = asyncHandler(async (_req, res) => {
  const items = await Gallery.find().sort({ displayOrder: 1, createdAt: -1 });
  return sendSuccess(res, {
    message: 'All gallery records retrieved.',
    data: { items },
  });
});

export const createGalleryItem = asyncHandler(async (req, res) => {
  const created = await Gallery.create({
    ...req.body,
    uploadedBy: req.user._id,
  });

  await recordAudit({
    req,
    action: 'GALLERY_ITEM_CREATED',
    entityType: 'gallery',
    entityId: created._id,
    summary: `Added gallery item "${created.title}" in ${created.category}.`,
  });

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Gallery item created.',
    data: { item: created },
  });
});

export const updateGalleryItem = asyncHandler(async (req, res) => {
  const existing = await Gallery.findById(req.params.id);
  if (!existing) {
    throw new AppError('Gallery item not found.', 404, 'GALLERY_NOT_FOUND');
  }

  const previousPublicId = existing.publicId;
  Object.assign(existing, req.body);
  // If imageUrl changed without keeping the same publicId, clear stale publicId
  if (
    req.body.imageUrl !== undefined &&
    req.body.publicId === undefined &&
    req.body.imageUrl !== existing.imageUrl
  ) {
    existing.publicId = null;
  }
  await existing.save();

  if (previousPublicId && previousPublicId !== existing.publicId) {
    await destroyCloudinaryAssetSafely(previousPublicId);
  }

  await recordAudit({
    req,
    action: 'GALLERY_ITEM_UPDATED',
    entityType: 'gallery',
    entityId: existing._id,
    summary: `Updated gallery item "${existing.title}".`,
  });

  return sendSuccess(res, {
    message: 'Gallery item updated.',
    data: { item: existing },
  });
});

export const deleteGalleryItem = asyncHandler(async (req, res) => {
  const deleted = await Gallery.findByIdAndDelete(req.params.id);
  if (!deleted) {
    throw new AppError('Gallery item not found.', 404, 'GALLERY_NOT_FOUND');
  }

  if (deleted.publicId) {
    await destroyCloudinaryAssetSafely(deleted.publicId);
  }

  await recordAudit({
    req,
    action: 'GALLERY_ITEM_DELETED',
    entityType: 'gallery',
    entityId: req.params.id,
    summary: `Deleted gallery item "${deleted.title}".`,
  });

  return sendSuccess(res, {
    message: 'Gallery item deleted.',
  });
});
