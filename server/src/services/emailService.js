import { Booking } from '../models/Booking.js';
import { Meeting } from '../models/Meeting.js';
import { Setting } from '../models/Setting.js';
import { User } from '../models/User.js';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { recordAudit } from './auditService.js';
import {
  getMailTransporter,
  getVerifiedFromHeader,
  isMailServiceReady,
} from '../config/mailer.js';
import {
  buildCustomerBookingCancelledEmail,
  buildCustomerBookingConfirmedEmail,
  buildCustomerBookingHoldEmail,
  buildCustomerMeetingApprovedEmail,
  buildCustomerMeetingReceivedEmail,
  buildCustomerMeetingRejectedEmail,
  buildCustomerMeetingRescheduledEmail,
  buildCustomerPaymentFailedEmail,
  buildOwnerMeetingUpdatedEmail,
  buildOwnerNewBookingHoldEmail,
  buildOwnerNewMeetingRequestEmail,
  buildOwnerPaymentCapturedEmail,
  buildOwnerPaymentFailedEmail,
} from '../utils/emailTemplates.js';

async function loadSettingsSnapshot() {
  try {
    return await Setting.findOne({ key: 'main' }).lean();
  } catch {
    return null;
  }
}

/**
 * Resolves the venue owner's notification email strictly from configured
 * database settings or seeded owner account — never invents fake addresses.
 */
export async function resolveConfiguredOwnerEmail(settingsSnapshot = null) {
  const settings = settingsSnapshot || (await loadSettingsSnapshot());
  if (settings?.contact?.email) {
    return settings.contact.email.trim().toLowerCase();
  }
  if (env.SEED_OWNER_EMAIL) {
    return env.SEED_OWNER_EMAIL.trim().toLowerCase();
  }
  try {
    const ownerDoc = await User.findOne({ role: 'owner', isActive: true })
      .select('email')
      .lean();
    if (ownerDoc?.email) {
      return ownerDoc.email.trim().toLowerCase();
    }
  } catch {
    // Non-fatal
  }
  return null;
}

/**
 * Atomically claims a notification key on Booking or Meeting so replayed
 * payment callbacks/webhooks or duplicate calls NEVER send duplicate emails.
 */
async function claimNotificationOnce(Model, entityId, dedupKey) {
  if (!entityId || !dedupKey) return true;
  try {
    const result = await Model.updateOne(
      { _id: entityId, notificationsSent: { $ne: dedupKey } },
      { $addToSet: { notificationsSent: dedupKey } }
    );
    return result.modifiedCount === 1;
  } catch (err) {
    logger.warn(
      { errorName: err?.name, dedupKey },
      'Notification deduplication check failed; skipping duplicate send'
    );
    return false;
  }
}

const EMAIL_SEND_TIMEOUT_MS = 12000;

async function releaseNotificationClaim(Model, entityId, dedupKey) {
  if (!Model || !entityId || !dedupKey) return;
  try {
    await Model.updateOne(
      { _id: entityId },
      { $pull: { notificationsSent: dedupKey } }
    );
  } catch (err) {
    logger.warn(
      { errorName: err?.name, dedupKey },
      'Failed to release notification deduplication claim'
    );
  }
}

/**
 * Dispatches notification tasks asynchronously in runtime environments so
 * slow/blocked outbound SMTP on hosting platforms never stalls HTTP responses,
 * while awaiting deterministically during automated Vitest execution.
 */
export async function scheduleNotificationTask(taskFn) {
  if (typeof taskFn !== 'function') return null;
  if (process.env.NODE_ENV === 'test') {
    return taskFn();
  }
  void Promise.resolve()
    .then(taskFn)
    .catch((err) => {
      logger.warn(
        { errorName: err?.name },
        'Background email notification task failed (non-fatal)'
      );
    });
  return null;
}

export async function dispatchEmailSafely({
  to,
  subject,
  html,
  text,
  notificationType,
  entityCode = null,
  entityType = 'notification',
  entityId = null,
  timeoutMs = EMAIL_SEND_TIMEOUT_MS,
}) {
  if (!to) {
    logger.info(
      { notificationType, entityCode, status: 'skipped_no_recipient' },
      'Skipped email notification because recipient email is not configured'
    );
    return { sent: false, reason: 'no_recipient' };
  }

  if (!isMailServiceReady()) {
    logger.info(
      { notificationType, entityCode, status: 'skipped_smtp_not_configured' },
      'Skipped email notification because SMTP is not configured'
    );
    return { sent: false, reason: 'smtp_not_configured' };
  }

  const fromHeader = getVerifiedFromHeader();
  if (!fromHeader) {
    logger.warn(
      { notificationType, entityCode, status: 'skipped_missing_from' },
      'Skipped email notification because SMTP_FROM_EMAIL is not configured'
    );
    return { sent: false, reason: 'missing_from_address' };
  }

  let timeoutId = null;
  try {
    const transporter = getMailTransporter();
    const timeoutPromise = new Promise((_, reject) => {
      timeoutId = setTimeout(() => {
        const timeoutErr = new Error('SMTP sendMail timed out.');
        timeoutErr.code = 'ETIMEDOUT';
        reject(timeoutErr);
      }, timeoutMs);
    });

    const info = await Promise.race([
      transporter.sendMail({
        from: fromHeader,
        to,
        subject,
        html,
        text,
      }),
      timeoutPromise,
    ]);
    logger.info(
      {
        notificationType,
        entityCode,
        status: 'sent',
        messageId: info?.messageId || null,
      },
      'Transactional email delivered'
    );
    return { sent: true, messageId: info?.messageId || null };
  } catch (err) {
    const reason =
      err?.code === 'ETIMEDOUT' ? 'smtp_timeout' : 'smtp_delivery_failed';
    logger.error(
      {
        notificationType,
        entityCode,
        status: 'failed',
        errorName: err?.name,
        errorCode: err?.code || null,
        reason,
      },
      'Transactional email delivery failed (non-fatal)'
    );
    try {
      await recordAudit({
        actorType: 'system',
        action: 'EMAIL_NOTIFICATION_FAILED',
        entityType,
        entityId: entityId || null,
        summary: `Non-fatal email delivery failure (${notificationType}) for ${entityCode || 'system'}.`,
        metadata: {
          notificationType,
          entityCode,
          reason,
          errorCode: err?.code || null,
        },
      });
    } catch {
      // Never allow audit logging issues to escape email fault-tolerance boundary
    }
    return { sent: false, reason };
  } finally {
    if (timeoutId) clearTimeout(timeoutId);
  }
}

async function dispatchDeduplicatedEmail({
  Model,
  entityId,
  dedupKey,
  emailOptions,
}) {
  const claimed = await claimNotificationOnce(Model, entityId, dedupKey);
  if (!claimed) return { skippedDuplicate: true };

  const result = await dispatchEmailSafely({
    ...emailOptions,
    entityId,
  });

  if (
    !result.sent &&
    (result.reason === 'smtp_delivery_failed' || result.reason === 'smtp_timeout')
  ) {
    // Release claim only on transient delivery failures so safe retries can re-attempt without duplicating delivered recipients
    await releaseNotificationClaim(Model, entityId, dedupKey);
  }

  return result;
}

// ============================================================================
// DOMAIN NOTIFICATION ORCHESTRATORS (Fault-Tolerant & Deduplicated)
// ============================================================================

export async function sendBookingHoldNotifications(booking) {
  try {
    const settings = await loadSettingsSnapshot();
    const ownerEmail = await resolveConfiguredOwnerEmail(settings);

    const customerTpl = buildCustomerBookingHoldEmail(booking, settings);
    const ownerTpl = buildOwnerNewBookingHoldEmail(booking, settings);

    const [customerResult, ownerResult] = await Promise.all([
      dispatchDeduplicatedEmail({
        Model: Booking,
        entityId: booking._id,
        dedupKey: 'booking_hold_created:customer',
        emailOptions: {
          to: booking.customer?.email,
          ...customerTpl,
          notificationType: 'booking_hold_customer',
          entityCode: booking.bookingCode,
          entityType: 'booking',
        },
      }),
      dispatchDeduplicatedEmail({
        Model: Booking,
        entityId: booking._id,
        dedupKey: 'booking_hold_created:owner',
        emailOptions: {
          to: ownerEmail,
          ...ownerTpl,
          notificationType: 'booking_hold_owner',
          entityCode: booking.bookingCode,
          entityType: 'booking',
        },
      }),
    ]);

    return { customerResult, ownerResult };
  } catch (err) {
    logger.warn({ errorName: err?.name }, 'sendBookingHoldNotifications error');
    return { sent: false };
  }
}

export async function sendBookingConfirmedNotifications(
  booking,
  payment = null
) {
  try {
    const settings = await loadSettingsSnapshot();
    const ownerEmail = await resolveConfiguredOwnerEmail(settings);

    const customerTpl = buildCustomerBookingConfirmedEmail(
      booking,
      payment,
      settings
    );
    const ownerTpl = buildOwnerPaymentCapturedEmail(booking, payment, settings);

    const [customerResult, ownerResult] = await Promise.all([
      dispatchDeduplicatedEmail({
        Model: Booking,
        entityId: booking._id,
        dedupKey: 'booking_confirmed:customer',
        emailOptions: {
          to: booking.customer?.email,
          ...customerTpl,
          notificationType: 'booking_confirmed_customer',
          entityCode: booking.bookingCode,
          entityType: 'booking',
        },
      }),
      dispatchDeduplicatedEmail({
        Model: Booking,
        entityId: booking._id,
        dedupKey: 'booking_confirmed:owner',
        emailOptions: {
          to: ownerEmail,
          ...ownerTpl,
          notificationType: 'payment_captured_owner',
          entityCode: booking.bookingCode,
          entityType: 'booking',
        },
      }),
    ]);

    return { customerResult, ownerResult };
  } catch (err) {
    logger.warn(
      { errorName: err?.name },
      'sendBookingConfirmedNotifications error'
    );
    return { sent: false };
  }
}

export async function sendPaymentFailedNotifications(booking, payment) {
  try {
    const paymentKey =
      payment?.gatewayPaymentId ||
      payment?.gatewayOrderId ||
      String(payment?._id || 'attempt');
    const baseKey = `payment_failed:${paymentKey}`;

    const settings = await loadSettingsSnapshot();
    const ownerEmail = await resolveConfiguredOwnerEmail(settings);

    const customerTpl = buildCustomerPaymentFailedEmail(
      booking,
      payment,
      settings
    );
    const ownerTpl = buildOwnerPaymentFailedEmail(booking, payment, settings);

    const [customerResult, ownerResult] = await Promise.all([
      dispatchDeduplicatedEmail({
        Model: Booking,
        entityId: booking._id,
        dedupKey: `${baseKey}:customer`,
        emailOptions: {
          to: booking.customer?.email,
          ...customerTpl,
          notificationType: 'payment_failed_customer',
          entityCode: booking.bookingCode,
          entityType: 'booking',
        },
      }),
      dispatchDeduplicatedEmail({
        Model: Booking,
        entityId: booking._id,
        dedupKey: `${baseKey}:owner`,
        emailOptions: {
          to: ownerEmail,
          ...ownerTpl,
          notificationType: 'payment_failed_owner',
          entityCode: booking.bookingCode,
          entityType: 'booking',
        },
      }),
    ]);

    return { customerResult, ownerResult };
  } catch (err) {
    logger.warn(
      { errorName: err?.name },
      'sendPaymentFailedNotifications error'
    );
    return { sent: false };
  }
}

export async function sendBookingCancelledNotification(booking) {
  try {
    const settings = await loadSettingsSnapshot();
    const customerTpl = buildCustomerBookingCancelledEmail(booking, settings);

    const customerResult = await dispatchDeduplicatedEmail({
      Model: Booking,
      entityId: booking._id,
      dedupKey: `booking_${booking.status}:customer`,
      emailOptions: {
        to: booking.customer?.email,
        ...customerTpl,
        notificationType: 'booking_cancelled_customer',
        entityCode: booking.bookingCode,
        entityType: 'booking',
      },
    });

    return { customerResult };
  } catch (err) {
    logger.warn(
      { errorName: err?.name },
      'sendBookingCancelledNotification error'
    );
    return { sent: false };
  }
}

export async function sendMeetingCreatedNotifications(meeting) {
  try {
    const settings = await loadSettingsSnapshot();
    const ownerEmail = await resolveConfiguredOwnerEmail(settings);

    const customerTpl = buildCustomerMeetingReceivedEmail(meeting, settings);
    const ownerTpl = buildOwnerNewMeetingRequestEmail(meeting, settings);

    const [customerResult, ownerResult] = await Promise.all([
      dispatchDeduplicatedEmail({
        Model: Meeting,
        entityId: meeting._id,
        dedupKey: 'meeting_created:customer',
        emailOptions: {
          to: meeting.email,
          ...customerTpl,
          notificationType: 'meeting_received_customer',
          entityCode: meeting.meetingCode,
          entityType: 'meeting',
        },
      }),
      dispatchDeduplicatedEmail({
        Model: Meeting,
        entityId: meeting._id,
        dedupKey: 'meeting_created:owner',
        emailOptions: {
          to: ownerEmail,
          ...ownerTpl,
          notificationType: 'meeting_received_owner',
          entityCode: meeting.meetingCode,
          entityType: 'meeting',
        },
      }),
    ]);

    return { customerResult, ownerResult };
  } catch (err) {
    logger.warn(
      { errorName: err?.name },
      'sendMeetingCreatedNotifications error'
    );
    return { sent: false };
  }
}

export async function sendMeetingStatusNotifications(meeting) {
  try {
    const status = meeting.status;
    const scheduleStamp = `${meeting.scheduledDate || ''}:${meeting.scheduledTimeSlot || ''}`;
    const baseKey = `meeting_status:${status}:${scheduleStamp}`;

    const settings = await loadSettingsSnapshot();
    const ownerEmail = await resolveConfiguredOwnerEmail(settings);

    let customerTpl = null;
    if (status === 'approved') {
      customerTpl = buildCustomerMeetingApprovedEmail(meeting, settings);
    } else if (status === 'rejected') {
      customerTpl = buildCustomerMeetingRejectedEmail(meeting, settings);
    } else if (status === 'rescheduled') {
      customerTpl = buildCustomerMeetingRescheduledEmail(meeting, settings);
    }

    const promises = [];
    if (customerTpl) {
      promises.push(
        dispatchDeduplicatedEmail({
          Model: Meeting,
          entityId: meeting._id,
          dedupKey: `${baseKey}:customer`,
          emailOptions: {
            to: meeting.email,
            ...customerTpl,
            notificationType: `meeting_${status}_customer`,
            entityCode: meeting.meetingCode,
            entityType: 'meeting',
          },
        })
      );
    }

    if (status === 'rescheduled' || status === 'cancelled') {
      const ownerTpl = buildOwnerMeetingUpdatedEmail(meeting, settings);
      promises.push(
        dispatchDeduplicatedEmail({
          Model: Meeting,
          entityId: meeting._id,
          dedupKey: `${baseKey}:owner`,
          emailOptions: {
            to: ownerEmail,
            ...ownerTpl,
            notificationType: `meeting_${status}_owner`,
            entityCode: meeting.meetingCode,
            entityType: 'meeting',
          },
        })
      );
    }

    await Promise.all(promises);
    return { sent: true };
  } catch (err) {
    logger.warn(
      { errorName: err?.name },
      'sendMeetingStatusNotifications error'
    );
    return { sent: false };
  }
}
