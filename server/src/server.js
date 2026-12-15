import mongoose from 'mongoose';
import app from './app.js';
import { env } from './config/env.js';
import { connectDB } from './config/db.js';
import { logger } from './config/logger.js';
import {
  startExpireHoldsJob,
  stopExpireHoldsJob,
} from './jobs/expireHoldsJob.js';

let server;

async function startServer() {
  try {
    await connectDB();
    startExpireHoldsJob();

    server = app.listen(env.PORT, () => {
      logger.info(
        `Virat Palace API listening on port ${env.PORT} (${env.NODE_ENV})`
      );
    });
  } catch (error) {
    logger.fatal({ err: error }, 'Server startup failed');
    process.exit(1);
  }
}

async function shutdown(signal) {
  logger.info({ signal }, 'Shutting down server gracefully');
  stopExpireHoldsJob();
  if (server) {
    server.close(async () => {
      if (mongoose.connection.readyState !== 0) {
        await mongoose.connection.close();
      }
      process.exit(0);
    });
  } else {
    process.exit(0);
  }
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

process.on('unhandledRejection', (reason) => {
  logger.fatal(
    {
      errorName: reason?.name || 'UnhandledRejection',
      message: reason?.message || String(reason),
    },
    'Unhandled promise rejection detected'
  );
  shutdown('unhandledRejection');
});

process.on('uncaughtException', (err) => {
  logger.fatal(
    {
      errorName: err?.name || 'UncaughtException',
      message: err?.message || String(err),
    },
    'Uncaught exception detected'
  );
  shutdown('uncaughtException');
});

startServer();
