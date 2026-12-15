import { Booking } from '../models/Booking.js';
import { Meeting } from '../models/Meeting.js';
import { Setting } from '../models/Setting.js';
import { User } from '../models/User.js';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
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

export async function dispatchEmailSafely({
  to,
  subject,
  html,
  text,
  notificationType,
  entityCode = null,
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

  try {
    const transporter = getMailTransporter();
    const info = await transporter.sendMail({
      from: fromHeader,
      to,
      subject,
      html,
      text,
    });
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
    logger.error(
      {
        notificationType,
        entityCode,
        status: 'failed',
        errorName: err?.name,
        errorCode: err?.code || null,
      },
      'Transactional email delivery failed (non-fatal)'
    );
    return { sent: false, reason: 'smtp_delivery_failed' };
  }
}

// ============================================================================
// DOMAIN NOTIFICATION ORCHESTRATORS (Fault-Tolerant & Deduplicated)
// ============================================================================

export async function sendBookingHoldNotifications(booking) {
  try {
    const claimed = await claimNotificationOnce(
      Booking,
      booking._id,
      'booking_hold_created'
    );
    if (!claimed) return { skippedDuplicate: true };

    const settings = await loadSettingsSnapshot();
    const ownerEmail = await resolveConfiguredOwnerEmail(settings);

    const customerTpl = buildCustomerBookingHoldEmail(booking, settings);
    const ownerTpl = buildOwnerNewBookingHoldEmail(booking, settings);

    const [customerResult, ownerResult] = await Promise.all([
      dispatchEmailSafely({
        to: booking.customer?.email,
        ...customerTpl,
        notificationType: 'booking_hold_customer',
        entityCode: booking.bookingCode,
      }),
      dispatchEmailSafely({
        to: ownerEmail,
        ...ownerTpl,
        notificationType: 'booking_hold_owner',
        entityCode: booking.bookingCode,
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
    const claimed = await claimNotificationOnce(
      Booking,
      booking._id,
      'booking_confirmed'
    );
    if (!claimed) return { skippedDuplicate: true };

    const settings = await loadSettingsSnapshot();
    const ownerEmail = await resolveConfiguredOwnerEmail(settings);

    const customerTpl = buildCustomerBookingConfirmedEmail(
      booking,
      payment,
      settings
    );
    const ownerTpl = buildOwnerPaymentCapturedEmail(booking, payment, settings);

    const [customerResult, ownerResult] = await Promise.all([
      dispatchEmailSafely({
        to: booking.customer?.email,
        ...customerTpl,
        notificationType: 'booking_confirmed_customer',
        entityCode: booking.bookingCode,
      }),
      dispatchEmailSafely({
        to: ownerEmail,
        ...ownerTpl,
        notificationType: 'payment_captured_owner',
        entityCode: booking.bookingCode,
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
    const claimed = await claimNotificationOnce(
      Booking,
      booking._id,
      `payment_failed:${paymentKey}`
    );
    if (!claimed) return { skippedDuplicate: true };

    const settings = await loadSettingsSnapshot();
    const ownerEmail = await resolveConfiguredOwnerEmail(settings);

    const customerTpl = buildCustomerPaymentFailedEmail(
      booking,
      payment,
      settings
    );
    const ownerTpl = buildOwnerPaymentFailedEmail(booking, payment, settings);

    const [customerResult, ownerResult] = await Promise.all([
      dispatchEmailSafely({
        to: booking.customer?.email,
        ...customerTpl,
        notificationType: 'payment_failed_customer',
        entityCode: booking.bookingCode,
      }),
      dispatchEmailSafely({
        to: ownerEmail,
        ...ownerTpl,
        notificationType: 'payment_failed_owner',
        entityCode: booking.bookingCode,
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
    const claimed = await claimNotificationOnce(
      Booking,
      booking._id,
      `booking_${booking.status}`
    );
    if (!claimed) return { skippedDuplicate: true };

    const settings = await loadSettingsSnapshot();
    const customerTpl = buildCustomerBookingCancelledEmail(booking, settings);

    const customerResult = await dispatchEmailSafely({
      to: booking.customer?.email,
      ...customerTpl,
      notificationType: 'booking_cancelled_customer',
      entityCode: booking.bookingCode,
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
    const claimed = await claimNotificationOnce(
      Meeting,
      meeting._id,
      'meeting_created'
    );
    if (!claimed) return { skippedDuplicate: true };

    const settings = await loadSettingsSnapshot();
    const ownerEmail = await resolveConfiguredOwnerEmail(settings);

    const customerTpl = buildCustomerMeetingReceivedEmail(meeting, settings);
    const ownerTpl = buildOwnerNewMeetingRequestEmail(meeting, settings);

    const [customerResult, ownerResult] = await Promise.all([
      dispatchEmailSafely({
        to: meeting.email,
        ...customerTpl,
        notificationType: 'meeting_received_customer',
        entityCode: meeting.meetingCode,
      }),
      dispatchEmailSafely({
        to: ownerEmail,
        ...ownerTpl,
        notificationType: 'meeting_received_owner',
        entityCode: meeting.meetingCode,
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
    const dedupKey = `meeting_status:${status}:${scheduleStamp}`;

    const claimed = await claimNotificationOnce(Meeting, meeting._id, dedupKey);
    if (!claimed) return { skippedDuplicate: true };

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
        dispatchEmailSafely({
          to: meeting.email,
          ...customerTpl,
          notificationType: `meeting_${status}_customer`,
          entityCode: meeting.meetingCode,
        })
      );
    }

    if (status === 'rescheduled' || status === 'cancelled') {
      const ownerTpl = buildOwnerMeetingUpdatedEmail(meeting, settings);
      promises.push(
        dispatchEmailSafely({
          to: ownerEmail,
          ...ownerTpl,
          notificationType: `meeting_${status}_owner`,
          entityCode: meeting.meetingCode,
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
