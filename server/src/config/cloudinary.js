import { v2 as cloudinary } from 'cloudinary';
import { env } from './env.js';
import { AppError } from '../middleware/errorMiddleware.js';

let configured = false;
let testCloudinaryOverride = null;

export function setCloudinaryClientForTesting(mockClient) {
  testCloudinaryOverride = mockClient;
}

export function isCloudinaryReady() {
  if (testCloudinaryOverride) return true;
  return Boolean(env.IS_CLOUDINARY_CONFIGURED);
}

export function getCloudinaryClient() {
  if (testCloudinaryOverride) {
    return testCloudinaryOverride;
  }

  if (!env.IS_CLOUDINARY_CONFIGURED) {
    throw new AppError(
      'Cloudinary image storage is not configured on this server yet. Please configure CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET in server/.env, or enter a hosted image URL.',
      503,
      'CLOUDINARY_NOT_CONFIGURED'
    );
  }

  if (!configured) {
    cloudinary.config({
      cloud_name: env.CLOUDINARY_CLOUD_NAME,
      api_key: env.CLOUDINARY_API_KEY,
      api_secret: env.CLOUDINARY_API_SECRET,
      secure: true,
    });
    configured = true;
  }

  return cloudinary;
}
