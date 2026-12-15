import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { z } from 'zod';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const booleanFromEnvString = z
  .union([z.boolean(), z.string()])
  .optional()
  .transform((val) => {
    if (typeof val === 'boolean') return val;
    if (!val) return false;
    return ['true', '1', 'yes'].includes(val.trim().toLowerCase());
  });

const originListString = z
  .string()
  .optional()
  .refine(
    (val) => {
      if (!val || !val.trim()) return true;
      const items = val
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      return items.every((item) => {
        try {
          const parsedUrl = new URL(item);
          return parsedUrl.protocol === 'http:' || parsedUrl.protocol === 'https:';
        } catch {
          return false;
        }
      });
    },
    { message: 'CLIENT_URL / FRONTEND_URL must contain valid http(s) origin URL(s).' }
  );

const rawEnvSchema = z
  .object({
    SERVER_PORT: z.coerce.number().int().positive().optional(),
    PORT: z.coerce.number().int().positive().optional(),
    NODE_ENV: z
      .enum(['development', 'test', 'production'])
      .default('development'),
    LOG_LEVEL: z
      .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
      .default('info'),
    CLIENT_URL: originListString,
    FRONTEND_URL: originListString,
    MONGO_URI: z.string().optional().default(''),
    JWT_SECRET: z.string().optional().default(''),
    JWT_ACCESS_SECRET: z.string().optional().default(''),
    JWT_EXPIRES_IN: z.string().default('1d'),
    COOKIE_SAME_SITE: z.enum(['lax', 'strict', 'none']).default('lax'),
    COOKIE_DOMAIN: z.string().optional().default(''),
    SEED_OWNER_NAME: z.string().optional().default(''),
    SEED_OWNER_EMAIL: z.string().optional().default(''),
    SEED_OWNER_PASSWORD: z.string().optional().default(''),
    // Razorpay Test Mode credentials (optional during development; live keys blocked)
    RAZORPAY_KEY_ID: z.string().trim().optional().default(''),
    RAZORPAY_KEY_SECRET: z.string().trim().optional().default(''),
    RAZORPAY_WEBHOOK_SECRET: z.string().trim().optional().default(''),
    // Cloudinary Media Storage (optional until configured)
    CLOUDINARY_CLOUD_NAME: z.string().trim().optional().default(''),
    CLOUDINARY_API_KEY: z.string().trim().optional().default(''),
    CLOUDINARY_API_SECRET: z.string().trim().optional().default(''),
    // Nodemailer SMTP Transactional Email (optional until configured)
    SMTP_HOST: z.string().trim().optional().default(''),
    SMTP_PORT: z.coerce.number().int().positive().default(587),
    SMTP_SECURE: booleanFromEnvString.default(false),
    SMTP_USER: z.string().trim().optional().default(''),
    SMTP_PASSWORD: z.string().optional().default(''),
    SMTP_PASS: z.string().optional().default(''),
    SMTP_FROM_NAME: z.string().trim().default('Virat Palace'),
    SMTP_FROM_EMAIL: z.string().trim().optional().default(''),
  })
  .superRefine((val, ctx) => {
    const hasKeyId = Boolean(val.RAZORPAY_KEY_ID);
    const hasKeySecret = Boolean(val.RAZORPAY_KEY_SECRET);

    if (hasKeyId !== hasKeySecret) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: [hasKeyId ? 'RAZORPAY_KEY_SECRET' : 'RAZORPAY_KEY_ID'],
        message:
          'RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET must both be configured together, or both left empty.',
      });
    }

    if (hasKeyId && !val.RAZORPAY_KEY_ID.startsWith('rzp_test_')) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['RAZORPAY_KEY_ID'],
        message:
          'Only Razorpay Test Mode keys (starting with "rzp_test_") are permitted. Live payment keys ("rzp_live_") are disabled.',
      });
    }
  });

const parsed = rawEnvSchema.safeParse(process.env);

if (!parsed.success) {
  console.error(
    'Invalid environment configuration:',
    parsed.error.flatten().fieldErrors
  );
  process.exit(1);
}

const data = parsed.data;
const resolvedJwtSecret = data.JWT_SECRET || data.JWT_ACCESS_SECRET || '';
const resolvedSmtpPassword = data.SMTP_PASSWORD || data.SMTP_PASS || '';

if (data.NODE_ENV === 'production') {
  const prodErrors = [];
  if (!data.MONGO_URI) {
    prodErrors.push('MONGO_URI is required in production.');
  }
  if (!resolvedJwtSecret || resolvedJwtSecret.length < 32) {
    prodErrors.push(
      'JWT_SECRET must be at least 32 characters long in production.'
    );
  }
  if (prodErrors.length > 0) {
    console.error('Production environment validation failed:', prodErrors);
    process.exit(1);
  }
}

const REDACTED_ENV_KEYS = new Set([
  'MONGO_URI',
  'JWT_SECRET',
  'SEED_OWNER_PASSWORD',
  'RAZORPAY_KEY_SECRET',
  'RAZORPAY_WEBHOOK_SECRET',
  'CLOUDINARY_API_SECRET',
  'SMTP_PASSWORD',
]);

function buildSafeSnapshot(target) {
  const safe = {};
  for (const [key, value] of Object.entries(target)) {
    if (REDACTED_ENV_KEYS.has(key)) {
      safe[key] = value ? '[REDACTED]' : '';
    } else {
      safe[key] = value;
    }
  }
  return safe;
}

// Automated tests must NEVER reach live Cloudinary or SMTP, even when real credentials exist in server/.env.
// Test suites inject mock clients via setCloudinaryClientForTesting / setMailTransporterForTesting instead.
const isTestEnv = data.NODE_ENV === 'test';

const isCloudinaryConfigured = !isTestEnv && Boolean(
  data.CLOUDINARY_CLOUD_NAME &&
    data.CLOUDINARY_API_KEY &&
    data.CLOUDINARY_API_SECRET
);

const isSmtpConfigured = !isTestEnv && Boolean(
  data.SMTP_HOST &&
    data.SMTP_PORT &&
    (data.SMTP_FROM_EMAIL || data.SMTP_USER)
);

const rawOriginsInput =
  data.CLIENT_URL || data.FRONTEND_URL || 'http://localhost:5173';
const allowedOrigins = Array.from(
  new Set(
    rawOriginsInput
      .split(',')
      .map((s) => s.trim().replace(/\/+$/, ''))
      .filter(Boolean)
  )
);
if (allowedOrigins.length === 0) {
  allowedOrigins.push('http://localhost:5173');
}

const rawEnvExport = {
  PORT: data.SERVER_PORT || data.PORT || 5000,
  SERVER_PORT: data.SERVER_PORT || data.PORT || 5000,
  NODE_ENV: data.NODE_ENV,
  LOG_LEVEL: data.NODE_ENV === 'test' ? 'silent' : data.LOG_LEVEL,
  CLIENT_URL: allowedOrigins[0],
  FRONTEND_URL: allowedOrigins[0],
  ALLOWED_ORIGINS: Object.freeze(allowedOrigins),
  MONGO_URI: data.MONGO_URI,
  JWT_SECRET: resolvedJwtSecret,
  JWT_EXPIRES_IN: data.JWT_EXPIRES_IN,
  COOKIE_SAME_SITE: data.COOKIE_SAME_SITE,
  COOKIE_DOMAIN: data.COOKIE_DOMAIN,
  SEED_OWNER_NAME: data.SEED_OWNER_NAME,
  SEED_OWNER_EMAIL: data.SEED_OWNER_EMAIL,
  SEED_OWNER_PASSWORD: data.SEED_OWNER_PASSWORD,
  RAZORPAY_KEY_ID: data.RAZORPAY_KEY_ID,
  RAZORPAY_KEY_SECRET: data.RAZORPAY_KEY_SECRET,
  RAZORPAY_WEBHOOK_SECRET: data.RAZORPAY_WEBHOOK_SECRET,
  IS_RAZORPAY_CONFIGURED: Boolean(
    data.RAZORPAY_KEY_ID && data.RAZORPAY_KEY_SECRET
  ),
  IS_RAZORPAY_WEBHOOK_CONFIGURED: Boolean(data.RAZORPAY_WEBHOOK_SECRET),
  CLOUDINARY_CLOUD_NAME: data.CLOUDINARY_CLOUD_NAME,
  CLOUDINARY_API_KEY: data.CLOUDINARY_API_KEY,
  CLOUDINARY_API_SECRET: data.CLOUDINARY_API_SECRET,
  IS_CLOUDINARY_CONFIGURED: isCloudinaryConfigured,
  SMTP_HOST: data.SMTP_HOST,
  SMTP_PORT: data.SMTP_PORT,
  SMTP_SECURE: data.SMTP_SECURE,
  SMTP_USER: data.SMTP_USER,
  SMTP_PASSWORD: resolvedSmtpPassword,
  SMTP_FROM_NAME: data.SMTP_FROM_NAME || 'Virat Palace',
  SMTP_FROM_EMAIL: data.SMTP_FROM_EMAIL || data.SMTP_USER || '',
  IS_SMTP_CONFIGURED: isSmtpConfigured,
};

Object.defineProperties(rawEnvExport, {
  toJSON: {
    value() {
      return buildSafeSnapshot(this);
    },
    enumerable: false,
  },
  [Symbol.for('nodejs.util.inspect.custom')]: {
    value() {
      return buildSafeSnapshot(this);
    },
    enumerable: false,
  },
});

export const env = Object.freeze(rawEnvExport);
