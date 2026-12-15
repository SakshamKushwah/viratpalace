import pino from 'pino';
import pinoHttp from 'pino-http';
import { env } from './env.js';

export const logger = pino({
  level: env.LOG_LEVEL,
  redact: {
    paths: [
      'req.headers.authorization',
      'req.headers.cookie',
      'req.headers["x-razorpay-signature"]',
      'res.headers["set-cookie"]',
      '*.RAZORPAY_KEY_SECRET',
      '*.RAZORPAY_WEBHOOK_SECRET',
      '*.razorpayKeySecret',
      '*.razorpayWebhookSecret',
      '*.razorpay_signature',
      '*.razorpaySignature',
      '*.CLOUDINARY_API_SECRET',
      '*.cloudinaryApiSecret',
      '*.SMTP_PASSWORD',
      '*.SMTP_PASS',
      '*.smtpPassword',
    ],
    censor: '[REDACTED]',
  },
});

export const httpLogger = pinoHttp({
  logger,
  autoLogging: env.NODE_ENV !== 'test',
});
