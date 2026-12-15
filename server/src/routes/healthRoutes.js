import { Router } from 'express';
import { env } from '../config/env.js';
import { getDatabaseName, getDatabaseStatus } from '../config/db.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { formatIstDateTime, IST_TIMEZONE } from '../utils/dateAndMoneyUtils.js';

const router = Router();

router.get('/', (_req, res) => {
  const now = new Date();
  return sendSuccess(res, {
    message: 'Virat Palace API server is running',
    data: {
      status: 'ok',
      service: 'virat-palace-api',
      environment: env.NODE_ENV,
      database: getDatabaseStatus(),
      databaseName: getDatabaseName(),
      timezone: IST_TIMEZONE,
      uptimeSeconds: Math.round(process.uptime()),
      timestamp: now.toISOString(),
      timestampIst: formatIstDateTime(now),
    },
  });
});

export default router;
