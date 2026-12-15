import { AppError, asyncHandler } from '../middleware/errorMiddleware.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { isCloudinaryReady } from '../config/cloudinary.js';
import {
  ALLOWED_IMAGE_MIME_TYPES,
  MAX_IMAGE_FILE_SIZE_BYTES,
} from '../middleware/uploadMiddleware.js';
import {
  ALLOWED_UPLOAD_TARGETS,
  CLOUDINARY_TARGET_FOLDERS,
  destroyCloudinaryAssetSafely,
  uploadImageBufferToCloudinary,
} from '../services/cloudinaryService.js';
import { recordAudit } from '../services/auditService.js';

export const getUploadServiceStatus = asyncHandler(async (_req, res) => {
  return sendSuccess(res, {
    message: 'Upload configuration status retrieved.',
    data: {
      isCloudinaryConfigured: isCloudinaryReady(),
      maxFileSizeBytes: MAX_IMAGE_FILE_SIZE_BYTES,
      allowedMimeTypes: ALLOWED_IMAGE_MIME_TYPES,
      folders: CLOUDINARY_TARGET_FOLDERS,
    },
  });
});

export const uploadAdminImage = asyncHandler(async (req, res) => {
  const target = String(req.body?.target || 'gallery')
    .trim()
    .toLowerCase();

  if (!ALLOWED_UPLOAD_TARGETS.includes(target)) {
    throw new AppError(
      `Invalid upload target. Must be one of: ${ALLOWED_UPLOAD_TARGETS.join(', ')}.`,
      400,
      'INVALID_UPLOAD_TARGET'
    );
  }

  const asset = await uploadImageBufferToCloudinary({
    buffer: req.file.buffer,
    target,
  });

  await recordAudit({
    req,
    actorId: req.user._id,
    actorType: 'owner',
    action: 'MEDIA_IMAGE_UPLOADED',
    entityType: 'media',
    entityId: asset.publicId,
    summary: `Owner uploaded image to ${asset.folder}.`,
    metadata: {
      publicId: asset.publicId,
      folder: asset.folder,
      mimeType: req.verifiedImageMime,
      bytes: asset.bytes,
    },
  });

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Image uploaded to Cloudinary.',
    data: { asset },
  });
});

export const deleteAdminImage = asyncHandler(async (req, res) => {
  const publicId = String(req.body?.publicId || '').trim();
  if (!publicId || !publicId.startsWith('virat-palace/')) {
    throw new AppError(
      'A valid Virat Palace Cloudinary publicId ("virat-palace/...") is required.',
      400,
      'INVALID_PUBLIC_ID'
    );
  }

  const outcome = await destroyCloudinaryAssetSafely(publicId);

  await recordAudit({
    req,
    actorId: req.user._id,
    actorType: 'owner',
    action: 'MEDIA_IMAGE_DELETED',
    entityType: 'media',
    entityId: publicId,
    summary: `Owner deleted Cloudinary asset ${publicId}.`,
    metadata: outcome,
  });

  return sendSuccess(res, {
    message: 'Cloudinary asset cleanup completed.',
    data: outcome,
  });
});
