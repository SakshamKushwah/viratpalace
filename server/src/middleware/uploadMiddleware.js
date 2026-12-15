import multer from 'multer';
import { AppError } from './errorMiddleware.js';

export const ALLOWED_IMAGE_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
];

export const MAX_IMAGE_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

export function detectImageMimeFromMagicBytes(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) {
    return null;
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'image/jpeg';
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'image/png';
  }

  // WebP: "RIFF" [4 bytes file size] "WEBP"
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }

  return null;
}

const multerMemoryUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_IMAGE_FILE_SIZE_BYTES,
    files: 1,
  },
});

export function uploadSingleVerifiedImage(req, res, next) {
  multerMemoryUpload.single('image')(req, res, (err) => {
    if (err) {
      if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
        return next(
          new AppError(
            'Image file exceeds the 5 MB maximum size limit.',
            400,
            'FILE_TOO_LARGE'
          )
        );
      }
      return next(
        new AppError(
          err.message || 'Invalid multipart image upload.',
          400,
          'UPLOAD_PARSE_ERROR'
        )
      );
    }

    if (!req.file || !Buffer.isBuffer(req.file.buffer) || req.file.size === 0) {
      return next(
        new AppError(
          'Please select an image file to upload.',
          400,
          'IMAGE_FILE_REQUIRED'
        )
      );
    }

    const declaredMime = String(req.file.mimetype || '').toLowerCase();
    if (!ALLOWED_IMAGE_MIME_TYPES.includes(declaredMime)) {
      return next(
        new AppError(
          'Unsupported image format. Only JPEG, PNG, and WebP images are permitted.',
          400,
          'INVALID_IMAGE_MIME'
        )
      );
    }

    const detectedMime = detectImageMimeFromMagicBytes(req.file.buffer);
    if (!detectedMime || !ALLOWED_IMAGE_MIME_TYPES.includes(detectedMime)) {
      return next(
        new AppError(
          'File signature check failed. The uploaded file is not a valid JPEG, PNG, or WebP image.',
          400,
          'INVALID_IMAGE_SIGNATURE'
        )
      );
    }

    if (declaredMime !== detectedMime) {
      return next(
        new AppError(
          `File content (${detectedMime}) does not match declared file type (${declaredMime}).`,
          400,
          'MIME_SIGNATURE_MISMATCH'
        )
      );
    }

    req.verifiedImageMime = detectedMime;
    return next();
  });
}
