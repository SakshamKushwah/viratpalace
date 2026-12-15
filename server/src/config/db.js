import mongoose from 'mongoose';
import { env } from './env.js';
import { logger } from './logger.js';

// Request-boundary NoSQL operator sanitization is enforced via sanitizeMiddleware + Zod schemas
mongoose.set('bufferCommands', false);

const DEFAULT_DB_NAME = 'virat_palace';

function redactUriCredentials(text) {
  if (!text || typeof text !== 'string') return text;
  return text.replace(/(mongodb(?:\+srv)?:\/\/)([^@/]+)@/gi, '$1[REDACTED]@');
}

export async function connectDB(overrideUri) {
  const uri = (overrideUri ?? env.MONGO_URI)?.trim();

  if (!uri) {
    logger.warn(
      'MONGO_URI is not set; running API without an active MongoDB connection.'
    );
    return false;
  }

  try {
    await mongoose.connect(uri, {
      dbName: DEFAULT_DB_NAME,
      serverSelectionTimeoutMS: 10000,
      maxPoolSize: 10,
    });
    logger.info(
      { databaseName: mongoose.connection.name },
      'Connected to MongoDB'
    );
    return true;
  } catch (error) {
    logger.error(
      {
        errorName: error?.name,
        errorCode: error?.code,
        reason: redactUriCredentials(error?.message),
      },
      'Failed to connect to MongoDB'
    );
    throw error;
  }
}

export function isDatabaseConnected() {
  return mongoose.connection.readyState === 1;
}

export function getDatabaseName() {
  return mongoose.connection.readyState === 1 ? mongoose.connection.name : null;
}

export function getDatabaseStatus() {
  if (mongoose.connection.readyState === 1) {
    return 'connected';
  }
  if (!env.MONGO_URI && mongoose.connection.readyState === 0) {
    return 'not_configured';
  }
  const states = {
    0: 'disconnected',
    1: 'connected',
    2: 'connecting',
    3: 'disconnecting',
  };
  return states[mongoose.connection.readyState] || 'unknown';
}
