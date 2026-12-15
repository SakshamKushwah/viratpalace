import crypto from 'node:crypto';
import {
  getCloudinaryClient,
  isCloudinaryReady,
} from '../config/cloudinary.js';
import { logger } from '../config/logger.js';
import { AppError } from '../middleware/errorMiddleware.js';

export const CLOUDINARY_TARGET_FOLDERS = Object.freeze({
  gallery: 'virat-palace/gallery',
  amenities: 'virat-palace/amenities',
  profile: 'virat-palace/profile',
  events: 'virat-palace/events',
});

export const ALLOWED_UPLOAD_TARGETS = Object.keys(CLOUDINARY_TARGET_FOLDERS);

function generateUniqueAssetName(target) {
  const ts = Date.now().toString(36);
  const rand = crypto.randomBytes(6).toString('hex');
  return `${target}_${ts}_${rand}`;
}

export async function uploadImageBufferToCloudinary({
  buffer,
  target = 'gallery',
}) {
  const folder = CLOUDINARY_TARGET_FOLDERS[target];
  if (!folder) {
    throw new AppError(
      `Invalid upload target "${target}". Allowed targets: ${ALLOWED_UPLOAD_TARGETS.join(', ')}.`,
      400,
      'INVALID_UPLOAD_TARGET'
    );
  }

  const client = getCloudinaryClient();
  const assetName = generateUniqueAssetName(target);

  // Support injectable test mock (`uploadBuffer`) as well as official cloudinary.v2 `upload_stream`
  if (typeof client.uploadBuffer === 'function') {
    const res = await client.uploadBuffer({
      buffer,
      folder,
      publicIdName: assetName,
    });
    return {
      imageUrl: res.secure_url,
      secureUrl: res.secure_url,
      publicId: res.public_id,
      folder,
      width: res.width ?? null,
      height: res.height ?? null,
      format: res.format ?? null,
      bytes: res.bytes ?? buffer.length,
    };
  }

  const result = await new Promise((resolve, reject) => {
    const uploadStream = client.uploader.upload_stream(
      {
        folder,
        public_id: assetName,
        resource_type: 'image',
        overwrite: false,
        unique_filename: false,
        transformation: [
          {
            width: 2048,
            height: 2048,
            crop: 'limit',
            quality: 'auto',
            fetch_format: 'auto',
          },
        ],
      },
      (err, uploaded) => {
        if (err) {
          reject(err);
        } else {
          resolve(uploaded);
        }
      }
    );
    uploadStream.end(buffer);
  }).catch((err) => {
    logger.error(
      { errorName: err?.name, httpCode: err?.http_code, target },
      'Cloudinary image upload failed'
    );
    throw new AppError(
      'Unable to upload image to Cloudinary storage. Please verify Cloudinary credentials or try again.',
      502,
      'CLOUDINARY_UPLOAD_FAILED'
    );
  });

  return {
    imageUrl: result.secure_url,
    secureUrl: result.secure_url,
    publicId: result.public_id,
    folder,
    width: result.width ?? null,
    height: result.height ?? null,
    format: result.format ?? null,
    bytes: result.bytes ?? buffer.length,
  };
}

/**
 * Deletes an asset from Cloudinary safely. Never throws if Cloudinary is
 * unconfigured or if the remote asset is already missing, so DB record cleanup
 * always succeeds cleanly.
 */
export async function destroyCloudinaryAssetSafely(publicId) {
  const cleanId = String(publicId || '').trim();
  if (!cleanId || !cleanId.startsWith('virat-palace/')) {
    return { attempted: false, result: 'skipped_non_managed_id' };
  }

  if (!isCloudinaryReady()) {
    logger.warn(
      { publicId: cleanId },
      'Skipped Cloudinary asset deletion because Cloudinary is not configured'
    );
    return { attempted: false, result: 'skipped_not_configured' };
  }

  try {
    const client = getCloudinaryClient();
    const response = await client.uploader.destroy(cleanId, {
      resource_type: 'image',
      invalidate: true,
    });
    return {
      attempted: true,
      result: response?.result || 'ok',
    };
  } catch (err) {
    logger.warn(
      { publicId: cleanId, errorName: err?.name, message: err?.message },
      'Failed to delete asset from Cloudinary; continuing safely'
    );
    return {
      attempted: true,
      result: 'error_ignored',
    };
  }
}
