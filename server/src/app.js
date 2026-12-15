import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { env } from './config/env.js';
import { httpLogger } from './config/logger.js';
import { globalRateLimiter } from './middleware/rateLimitMiddleware.js';
import { sanitizeRequest } from './middleware/sanitizeMiddleware.js';
import { notFoundHandler, errorHandler } from './middleware/errorMiddleware.js';
import apiV1Routes from './routes/index.js';
import webhookRoutes from './routes/webhookRoutes.js';

const app = express();

// Trust two proxy hops (Vercel Edge proxy -> Render reverse proxy) for accurate client IP rate limiting
app.set('trust proxy', 2);

app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", 'https://checkout.razorpay.com'],
        frameSrc: [
          "'self'",
          'https://api.razorpay.com',
          'https://checkout.razorpay.com',
        ],
        connectSrc: [
          "'self'",
          'https://api.razorpay.com',
          'https://lumberjack.razorpay.com',
        ],
        imgSrc: ["'self'", 'data:', 'https://res.cloudinary.com'],
        styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        fontSrc: ["'self'", 'data:', 'https://fonts.gstatic.com'],
      },
    },
  })
);

const allowedOriginsSet = new Set(env.ALLOWED_ORIGINS || [env.CLIENT_URL]);

app.use(
  cors({
    origin(origin, callback) {
      // Allow server-to-server / same-origin requests with no Origin header, or explicitly allowlisted origins
      if (!origin) {
        return callback(null, true);
      }
      const normalized = origin.trim().replace(/\/+$/, '');
      if (allowedOriginsSet.has(normalized)) {
        return callback(null, true);
      }
      return callback(null, false);
    },
    credentials: true,
  })
);
app.use(httpLogger);
app.use(cookieParser());

// Mount raw-body webhooks BEFORE express.json() and sanitizeRequest so raw bytes stay intact
app.use('/api/v1/webhooks', globalRateLimiter, webhookRoutes);

app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));
app.use(sanitizeRequest);

app.use('/api/v1', globalRateLimiter, apiV1Routes);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
