import { AuditLog } from '../models/AuditLog.js';
import { logger } from '../config/logger.js';

const SENSITIVE_KEYS = new Set([
  'password',
  'passwordHash',
  'newPassword',
  'currentPassword',
  'token',
  'secret',
  'RAZORPAY_KEY_SECRET',
  'RAZORPAY_WEBHOOK_SECRET',
  'razorpayKeySecret',
  'razorpayWebhookSecret',
  'key_secret',
  'razorpay_signature',
  'razorpaySignature',
  'CLOUDINARY_API_SECRET',
  'cloudinaryApiSecret',
  'SMTP_PASSWORD',
  'SMTP_PASS',
  'smtpPassword',
]);

function scrubMetadata(input) {
  if (!input || typeof input !== 'object') return input;
  if (Array.isArray(input)) return input.map(scrubMetadata);
  const clean = {};
  for (const [k, v] of Object.entries(input)) {
    if (SENSITIVE_KEYS.has(k)) {
      clean[k] = '[REDACTED]';
    } else {
      clean[k] = scrubMetadata(v);
    }
  }
  return clean;
}

export async function recordAudit({
  req,
  actorId = null,
  actorType = 'owner',
  action,
  entityType,
  entityId = null,
  summary,
  metadata = {},
}) {
  try {
    await AuditLog.create({
      actorId: actorId || req?.user?._id || null,
      actorType,
      action,
      entityType,
      entityId: entityId ? String(entityId) : null,
      summary,
      metadata: scrubMetadata(metadata),
      ipAddress: req?.ip || null,
      userAgent: req?.get?.('user-agent')?.slice(0, 300) || null,
    });
  } catch (err) {
    logger.warn({ err, action, entityType }, 'Failed to write audit log');
  }
}
