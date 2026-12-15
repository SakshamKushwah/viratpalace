import mongoose from 'mongoose';
import app from './app.js';
import { env } from './config/env.js';
import { connectDB } from './config/db.js';
import { logger } from './config/logger.js';
import {
  startExpireHoldsJob,
  stopExpireHoldsJob,
} from './jobs/expireHoldsJob.js';
import { expireStaleBookingHolds } from './services/bookingService.js';

let server;

async function startServer() {
  try {
    const dbConnected = await connectDB();

    if (dbConnected) {
      try {
        const sweepResult = await expireStaleBookingHolds();
        if (
          sweepResult.expiredBookingsCount > 0 ||
          sweepResult.releasedDatesCount > 0
        ) {
          logger.info(
            sweepResult,
            'Startup sweep released expired temporary booking holds'
          );
        }
      } catch (sweepError) {
        logger.warn(
          { errorName: sweepError?.name, message: sweepError?.message },
          'Startup hold-expiry sweep skipped cleanly'
        );
      }
    }

    startExpireHoldsJob();

    server = app.listen(env.PORT, '0.0.0.0', () => {
      logger.info(
        `Virat Palace API listening on 0.0.0.0:${env.PORT} (${env.NODE_ENV})`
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
