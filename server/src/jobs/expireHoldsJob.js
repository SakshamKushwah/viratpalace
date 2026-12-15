import { expireStaleBookingHolds } from '../services/bookingService.js';
import { isDatabaseConnected } from '../config/db.js';
import { logger } from '../config/logger.js';

let intervalHandle = null;

export function startExpireHoldsJob(intervalMs = 60_000) {
  if (intervalHandle) return intervalHandle;

  intervalHandle = setInterval(async () => {
    if (!isDatabaseConnected()) return;
    try {
      const result = await expireStaleBookingHolds();
      if (result.expiredBookingsCount > 0 || result.releasedDatesCount > 0) {
        logger.info(
          result,
          'Released expired temporary booking holds'
        );
      }
    } catch (err) {
      logger.warn({ err }, 'Periodic hold-expiry cleanup encountered an error');
    }
  }, intervalMs);

  if (typeof intervalHandle.unref === 'function') {
    intervalHandle.unref();
  }

  return intervalHandle;
}

export function stopExpireHoldsJob() {
  if (intervalHandle) {
    clearInterval(intervalHandle);
    intervalHandle = null;
  }
}
