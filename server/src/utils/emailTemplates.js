const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 2,
});

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatPaise(paise) {
  if (paise === null || paise === undefined) {
    return 'To be configured by owner';
  }
  return inrFormatter.format(paise / 100);
}

function formatIsoDateReadable(iso) {
  if (!iso || typeof iso !== 'string') return '';
  const parts = iso.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return iso;
  const months = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'May',
    'Jun',
    'Jul',
    'Aug',
    'Sep',
    'Oct',
    'Nov',
    'Dec',
  ];
  return `${String(parts[2]).padStart(2, '0')} ${months[parts[1] - 1] || ''} ${parts[0]}`;
}

function formatDateSpan(startDate, endDate) {
  if (!startDate) return '—';
  if (!endDate || endDate === startDate) return formatIsoDateReadable(startDate);
  return `${formatIsoDateReadable(startDate)} – ${formatIsoDateReadable(endDate)}`;
}

function buildVenueFooterInfo(settings) {
  const venueName = settings?.venueName || 'Virat Palace';
  const locality = settings?.address?.locality || 'Yaduvansh Nagar';
  const city = settings?.address?.city || 'Shikohabad';
  const state = settings?.address?.state || 'Uttar Pradesh';
  const phone = settings?.contact?.phone || null;
  const email = settings?.contact?.email || null;

  const contactBits = [];
  if (phone) contactBits.push(`Phone: ${escapeHtml(phone)}`);
  if (email) contactBits.push(`Email: ${escapeHtml(email)}`);

  return {
    venueName,
    addressLine: `${locality}, ${city}, ${state}, India`,
    contactHtml: contactBits.length > 0 ? contactBits.join(' &bull; ') : '',
  };
}

function wrapViratPalaceHtml({
  eyebrow,
  heading,
  greeting,
  introHtml,
  rows = [],
  calloutHtml = '',
  settings,
}) {
  const footer = buildVenueFooterInfo(settings);

  const tableRowsHtml = rows
    .filter((r) => r && r.label)
    .map(
      (r) => `
      <tr>
        <td style="padding:10px 14px;border-bottom:1px solid #E5DFD3;color:#5A6270;font-size:13px;font-weight:600;width:42%;">${escapeHtml(r.label)}</td>
        <td style="padding:10px 14px;border-bottom:1px solid #E5DFD3;color:#17243A;font-size:14px;font-weight:700;text-align:right;">${escapeHtml(r.value)}</td>
      </tr>`
    )
    .join('');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(heading)}</title>
</head>
<body style="margin:0;padding:24px 12px;background-color:#F6F1E8;font-family:'Lato',Arial,Helvetica,sans-serif;color:#17243A;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:620px;margin:0 auto;background-color:#FFFFFF;border:1px solid #CAC6BE;border-radius:12px;overflow:hidden;">
    <tr>
      <td style="background-color:#17243A;padding:28px 32px;border-bottom:3px solid #C6A15B;text-align:center;">
        <div style="color:#C6A15B;font-size:11px;letter-spacing:2.4px;text-transform:uppercase;font-weight:700;margin-bottom:6px;">
          ${escapeHtml(eyebrow)}
        </div>
        <h1 style="margin:0;color:#FFFFFF;font-family:Georgia,'Times New Roman',serif;font-size:26px;font-weight:600;">
          ${escapeHtml(footer.venueName)}
        </h1>
      </td>
    </tr>
    <tr>
      <td style="padding:28px 32px;">
        <h2 style="margin:0 0 12px 0;color:#17243A;font-family:Georgia,'Times New Roman',serif;font-size:21px;">
          ${escapeHtml(heading)}
        </h2>
        <p style="margin:0 0 14px 0;font-size:15px;line-height:1.6;color:#17243A;">
          ${escapeHtml(greeting)}
        </p>
        <p style="margin:0 0 20px 0;font-size:14px;line-height:1.65;color:#333E4F;">
          ${introHtml}
        </p>
        ${
          tableRowsHtml
            ? `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#FAF7F2;border:1px solid #E5DFD3;border-radius:8px;overflow:hidden;margin-bottom:20px;">${tableRowsHtml}</table>`
            : ''
        }
        ${
          calloutHtml
            ? `<div style="padding:14px 16px;background-color:#F6F1E8;border-left:4px solid #C6A15B;border-radius:6px;font-size:13px;line-height:1.6;color:#17243A;">${calloutHtml}</div>`
            : ''
        }
      </td>
    </tr>
    <tr>
      <td style="background-color:#17243A;padding:18px 32px;text-align:center;color:#F6F1E8;font-size:12px;line-height:1.6;">
        <div style="color:#C6A15B;font-weight:700;">${escapeHtml(footer.venueName)}</div>
        <div>${escapeHtml(footer.addressLine)}</div>
        ${footer.contactHtml ? `<div style="margin-top:4px;">${footer.contactHtml}</div>` : ''}
      </td>
    </tr>
  </table>
</body>
</html>`;
}

// ============================================================================
// CUSTOMER EMAILS (1–8)
// ============================================================================

export function buildCustomerBookingHoldEmail(booking, settings) {
  const venueName = settings?.venueName || 'Virat Palace';
  const isAdvanceConfigured = Boolean(
    settings?.bookingConfig?.isAdvanceConfigured
  );
  const advanceDisplay =
    isAdvanceConfigured && (booking.pricing?.advanceAmountPaise ?? 0) > 0
      ? formatPaise(booking.pricing.advanceAmountPaise)
      : 'To be confirmed with venue owner';

  const rows = [
    { label: 'Booking Reference', value: booking.bookingCode },
    { label: 'Celebration Type', value: booking.eventNameSnapshot },
    {
      label: 'Reserved Dates',
      value: `${formatDateSpan(booking.startDate, booking.endDate)} (${booking.totalDays}d)`,
    },
    { label: 'Expected Guests', value: `${booking.expectedGuests} Guests` },
    {
      label: 'Total Quotation',
      value: formatPaise(booking.pricing?.totalAmountPaise ?? 0),
    },
    { label: 'Advance Payable', value: advanceDisplay },
    ...(booking.holdExpiresAtIst
      ? [{ label: 'Hold Valid Until (IST)', value: booking.holdExpiresAtIst }]
      : []),
  ];

  const subject = `[${venueName}] Temporary Date Hold Reserved — ${booking.bookingCode}`;
  const html = wrapViratPalaceHtml({
    eyebrow: 'Temporary Date Hold',
    heading: `Dates Held Under ${booking.bookingCode}`,
    greeting: `Dear ${booking.customer?.fullName || 'Guest'},`,
    introHtml: `Your selected celebration dates at <strong>${escapeHtml(venueName)}</strong> are temporarily reserved under reference <strong>${escapeHtml(booking.bookingCode)}</strong>.`,
    rows,
    calloutHtml:
      'Complete your advance payment before the hold expiry time to confirm your dates permanently. Unconfirmed holds automatically release once the timer expires.',
    settings,
  });

  const text = `${venueName} — Temporary Date Hold Reserved (${booking.bookingCode})\nEvent: ${booking.eventNameSnapshot}\nDates: ${formatDateSpan(booking.startDate, booking.endDate)}\nTotal Quotation: ${formatPaise(booking.pricing?.totalAmountPaise ?? 0)}\nAdvance Payable: ${advanceDisplay}\nHold Valid Until: ${booking.holdExpiresAtIst || 'Active window'}`;

  return { subject, html, text };
}

export function buildCustomerBookingConfirmedEmail(booking, payment, settings) {
  const venueName = settings?.venueName || 'Virat Palace';
  const rows = [
    { label: 'Booking Reference', value: booking.bookingCode },
    { label: 'Booking Status', value: 'CONFIRMED' },
    { label: 'Celebration Type', value: booking.eventNameSnapshot },
    {
      label: 'Confirmed Dates',
      value: `${formatDateSpan(booking.startDate, booking.endDate)} (${booking.totalDays}d)`,
    },
    {
      label: 'Total Quotation',
      value: formatPaise(booking.pricing?.totalAmountPaise ?? 0),
    },
    {
      label: 'Amount Paid',
      value: formatPaise(booking.pricing?.amountPaidPaise ?? 0),
    },
    {
      label: 'Remaining Balance',
      value: formatPaise(booking.pricing?.remainingBalancePaise ?? 0),
    },
    ...(payment?.gatewayPaymentId
      ? [{ label: 'Payment Reference', value: payment.gatewayPaymentId }]
      : []),
  ];

  const subject = `[${venueName}] Booking Confirmed — ${booking.bookingCode}`;
  const html = wrapViratPalaceHtml({
    eyebrow: 'Official Booking Confirmation',
    heading: `Celebration Confirmed (${booking.bookingCode})`,
    greeting: `Dear ${booking.customer?.fullName || 'Guest'},`,
    introHtml: `We are delighted to confirm your celebration reservation at <strong>${escapeHtml(venueName)}</strong>. Your celebration dates are now officially locked as Booked.`,
    rows,
    calloutHtml:
      'Please retain this email and your booking reference code for venue planning and remaining balance settlement.',
    settings,
  });

  const text = `${venueName} — Booking Confirmed (${booking.bookingCode})\nEvent: ${booking.eventNameSnapshot}\nDates: ${formatDateSpan(booking.startDate, booking.endDate)}\nAmount Paid: ${formatPaise(booking.pricing?.amountPaidPaise ?? 0)}\nRemaining Balance: ${formatPaise(booking.pricing?.remainingBalancePaise ?? 0)}`;

  return { subject, html, text };
}

export function buildCustomerPaymentFailedEmail(booking, payment, settings) {
  const venueName = settings?.venueName || 'Virat Palace';
  const rows = [
    { label: 'Booking Reference', value: booking.bookingCode },
    { label: 'Celebration Type', value: booking.eventNameSnapshot },
    {
      label: 'Selected Dates',
      value: formatDateSpan(booking.startDate, booking.endDate),
    },
    {
      label: 'Attempted Advance',
      value: formatPaise(payment?.amountPaise ?? booking.pricing?.advanceAmountPaise ?? 0),
    },
    ...(payment?.failureReason
      ? [{ label: 'Gateway Reason', value: payment.failureReason }]
      : []),
  ];

  const subject = `[${venueName}] Payment Attempt Unsuccessful — ${booking.bookingCode}`;
  const html = wrapViratPalaceHtml({
    eyebrow: 'Payment Notice',
    heading: `Payment Could Not Be Completed (${booking.bookingCode})`,
    greeting: `Dear ${booking.customer?.fullName || 'Guest'},`,
    introHtml: `Your recent advance payment attempt for booking <strong>${escapeHtml(booking.bookingCode)}</strong> did not succeed, so your reservation is not yet confirmed.`,
    rows,
    calloutHtml:
      booking.status !== 'expired'
        ? 'If your temporary date hold window is still active, you may return to the booking page and retry your payment, or place a fresh reservation.'
        : 'Your temporary hold window has now elapsed. Please visit the booking calendar to check date availability and place a new hold.',
    settings,
  });

  const text = `${venueName} — Payment Attempt Unsuccessful (${booking.bookingCode})\nReason: ${payment?.failureReason || 'Payment failed'}`;

  return { subject, html, text };
}

export function buildCustomerBookingCancelledEmail(booking, settings) {
  const venueName = settings?.venueName || 'Virat Palace';
  const rows = [
    { label: 'Booking Reference', value: booking.bookingCode },
    { label: 'Updated Status', value: booking.status.toUpperCase() },
    { label: 'Celebration Type', value: booking.eventNameSnapshot },
    {
      label: 'Released Dates',
      value: formatDateSpan(booking.startDate, booking.endDate),
    },
    ...(booking.cancellationReason || booking.rejectionReason
      ? [
          {
            label: 'Venue Note',
            value: booking.cancellationReason || booking.rejectionReason,
          },
        ]
      : []),
  ];

  const subject = `[${venueName}] Reservation ${booking.status === 'rejected' ? 'Declined' : 'Cancelled'} — ${booking.bookingCode}`;
  const html = wrapViratPalaceHtml({
    eyebrow: 'Reservation Update',
    heading: `Booking ${booking.bookingCode} ${booking.status === 'rejected' ? 'Declined' : 'Cancelled'}`,
    greeting: `Dear ${booking.customer?.fullName || 'Guest'},`,
    introHtml: `Your reservation record <strong>${escapeHtml(booking.bookingCode)}</strong> at <strong>${escapeHtml(venueName)}</strong> has been marked as <strong>${escapeHtml(booking.status)}</strong> and the associated dates have been released.`,
    rows,
    calloutHtml:
      'If you have questions regarding rescheduling or applicable refund terms, please contact Virat Palace management with your booking reference.',
    settings,
  });

  const text = `${venueName} — Booking ${booking.bookingCode} ${booking.status}\nDates: ${formatDateSpan(booking.startDate, booking.endDate)}`;

  return { subject, html, text };
}

export function buildCustomerMeetingReceivedEmail(meeting, settings) {
  const venueName = settings?.venueName || 'Virat Palace';
  const rows = [
    { label: 'Meeting Reference', value: meeting.meetingCode },
    { label: 'Purpose', value: meeting.purpose },
    {
      label: 'Preferred Date',
      value: formatIsoDateReadable(meeting.preferredDate),
    },
    { label: 'Preferred Time Slot', value: meeting.preferredTimeSlot },
    { label: 'Current Status', value: 'Pending Owner Review' },
  ];

  const subject = `[${venueName}] Meeting Request Received — ${meeting.meetingCode}`;
  const html = wrapViratPalaceHtml({
    eyebrow: 'Venue Visit Request',
    heading: `Appointment Request Received (${meeting.meetingCode})`,
    greeting: `Dear ${meeting.customerName},`,
    introHtml: `Thank you for requesting an in-person consultation at <strong>${escapeHtml(venueName)}</strong>. We have logged your request and will notify you once the venue owner confirms your time slot.`,
    rows,
    calloutHtml:
      'Please wait for our confirmation email before travelling to the venue so we can ensure dedicated time with the owner.',
    settings,
  });

  const text = `${venueName} — Meeting Request Received (${meeting.meetingCode})\nPurpose: ${meeting.purpose}\nPreferred Date: ${formatIsoDateReadable(meeting.preferredDate)} (${meeting.preferredTimeSlot})`;

  return { subject, html, text };
}

export function buildCustomerMeetingApprovedEmail(meeting, settings) {
  const venueName = settings?.venueName || 'Virat Palace';
  const finalDate = meeting.scheduledDate || meeting.preferredDate;
  const finalSlot = meeting.scheduledTimeSlot || meeting.preferredTimeSlot;

  const rows = [
    { label: 'Meeting Reference', value: meeting.meetingCode },
    { label: 'Status', value: 'APPROVED' },
    { label: 'Purpose', value: meeting.purpose },
    { label: 'Confirmed Date', value: formatIsoDateReadable(finalDate) },
    { label: 'Confirmed Time Slot', value: finalSlot },
  ];

  const subject = `[${venueName}] Meeting Approved — ${meeting.meetingCode}`;
  const html = wrapViratPalaceHtml({
    eyebrow: 'Appointment Confirmed',
    heading: `Your Visit to ${venueName} is Confirmed`,
    greeting: `Dear ${meeting.customerName},`,
    introHtml: `Your appointment request <strong>${escapeHtml(meeting.meetingCode)}</strong> has been approved by the owner of <strong>${escapeHtml(venueName)}</strong>.`,
    rows,
    calloutHtml: meeting.ownerNotes
      ? `<strong>Note from Owner:</strong> ${escapeHtml(meeting.ownerNotes)}`
      : 'We look forward to welcoming you at Yaduvansh Nagar, Shikohabad.',
    settings,
  });

  const text = `${venueName} — Meeting Approved (${meeting.meetingCode})\nDate: ${formatIsoDateReadable(finalDate)} (${finalSlot})`;

  return { subject, html, text };
}

export function buildCustomerMeetingRejectedEmail(meeting, settings) {
  const venueName = settings?.venueName || 'Virat Palace';
  const rows = [
    { label: 'Meeting Reference', value: meeting.meetingCode },
    { label: 'Requested Date', value: formatIsoDateReadable(meeting.preferredDate) },
    { label: 'Requested Slot', value: meeting.preferredTimeSlot },
    ...(meeting.rejectionReason
      ? [{ label: 'Reason', value: meeting.rejectionReason }]
      : []),
  ];

  const subject = `[${venueName}] Meeting Request Update — ${meeting.meetingCode}`;
  const html = wrapViratPalaceHtml({
    eyebrow: 'Appointment Update',
    heading: `Unable to Accommodate Requested Slot (${meeting.meetingCode})`,
    greeting: `Dear ${meeting.customerName},`,
    introHtml: `Unfortunately, the owner is unavailable during the requested slot for appointment <strong>${escapeHtml(meeting.meetingCode)}</strong>.`,
    rows,
    calloutHtml:
      'You are warmly invited to request an alternate date or time slot on our Schedule a Meeting page.',
    settings,
  });

  const text = `${venueName} — Meeting Request Update (${meeting.meetingCode})\nReason: ${meeting.rejectionReason || 'Requested time slot unavailable.'}`;

  return { subject, html, text };
}

export function buildCustomerMeetingRescheduledEmail(meeting, settings) {
  const venueName = settings?.venueName || 'Virat Palace';
  const rows = [
    { label: 'Meeting Reference', value: meeting.meetingCode },
    { label: 'Status', value: 'RESCHEDULED' },
    { label: 'Purpose', value: meeting.purpose },
    {
      label: 'New Scheduled Date',
      value: formatIsoDateReadable(meeting.scheduledDate),
    },
    { label: 'New Time Slot', value: meeting.scheduledTimeSlot },
    {
      label: 'Original Request',
      value: `${formatIsoDateReadable(meeting.preferredDate)} (${meeting.preferredTimeSlot})`,
    },
  ];

  const subject = `[${venueName}] Meeting Rescheduled — ${meeting.meetingCode}`;
  const html = wrapViratPalaceHtml({
    eyebrow: 'Updated Appointment Schedule',
    heading: `Your Appointment Has Been Rescheduled (${meeting.meetingCode})`,
    greeting: `Dear ${meeting.customerName},`,
    introHtml: `Your venue visit at <strong>${escapeHtml(venueName)}</strong> has been rescheduled to the updated date and time below.`,
    rows,
    calloutHtml: meeting.ownerNotes
      ? `<strong>Note from Owner:</strong> ${escapeHtml(meeting.ownerNotes)}`
      : 'If this updated timing is inconvenient, please contact us to coordinate another window.',
    settings,
  });

  const text = `${venueName} — Meeting Rescheduled (${meeting.meetingCode})\nNew Date: ${formatIsoDateReadable(meeting.scheduledDate)} (${meeting.scheduledTimeSlot})`;

  return { subject, html, text };
}

// ============================================================================
// OWNER EMAILS (1–5)
// ============================================================================

export function buildOwnerNewBookingHoldEmail(booking, settings) {
  const venueName = settings?.venueName || 'Virat Palace';
  const rows = [
    { label: 'Booking Reference', value: booking.bookingCode },
    { label: 'Customer Name', value: booking.customer?.fullName },
    { label: 'Customer Mobile', value: booking.customer?.mobile },
    { label: 'Customer Email', value: booking.customer?.email },
    { label: 'Event Category', value: booking.eventNameSnapshot },
    {
      label: 'Held Dates',
      value: `${formatDateSpan(booking.startDate, booking.endDate)} (${booking.totalDays}d)`,
    },
    { label: 'Expected Guests', value: `${booking.expectedGuests}` },
    {
      label: 'Total Quotation',
      value: formatPaise(booking.pricing?.totalAmountPaise ?? 0),
    },
  ];

  const subject = `[Owner Alert] New Booking Hold ${booking.bookingCode} — ${booking.eventNameSnapshot}`;
  const html = wrapViratPalaceHtml({
    eyebrow: 'Owner Console Alert',
    heading: `New Customer Booking Hold (${booking.bookingCode})`,
    greeting: 'Hello Owner,',
    introHtml: `A customer placed a new temporary booking hold on <strong>${escapeHtml(venueName)}</strong>.`,
    rows,
    calloutHtml: booking.additionalRequirements
      ? `<strong>Customer Requirements:</strong> ${escapeHtml(booking.additionalRequirements)}`
      : 'Review this booking inside your Owner Admin Dashboard (/admin/bookings).',
    settings,
  });

  const text = `New Booking Hold: ${booking.bookingCode}\nCustomer: ${booking.customer?.fullName} (${booking.customer?.mobile})\nDates: ${formatDateSpan(booking.startDate, booking.endDate)}`;

  return { subject, html, text };
}

export function buildOwnerPaymentCapturedEmail(booking, payment, settings) {
  const rows = [
    { label: 'Booking Reference', value: booking.bookingCode },
    { label: 'Customer', value: `${booking.customer?.fullName} (${booking.customer?.mobile})` },
    { label: 'Event & Dates', value: `${booking.eventNameSnapshot} • ${formatDateSpan(booking.startDate, booking.endDate)}` },
    { label: 'Payment Captured', value: formatPaise(payment?.amountPaise ?? booking.pricing?.amountPaidPaise ?? 0) },
    { label: 'Remaining Balance', value: formatPaise(booking.pricing?.remainingBalancePaise ?? 0) },
    ...(payment?.gatewayPaymentId
      ? [{ label: 'Gateway Payment ID', value: payment.gatewayPaymentId }]
      : []),
  ];

  const subject = `[Owner Alert] Advance Payment Captured — ${booking.bookingCode}`;
  const html = wrapViratPalaceHtml({
    eyebrow: 'Payment Confirmed',
    heading: `Booking ${booking.bookingCode} Confirmed via Payment`,
    greeting: 'Hello Owner,',
    introHtml: `A customer payment has been verified and booking <strong>${escapeHtml(booking.bookingCode)}</strong> is now officially confirmed on the venue calendar.`,
    rows,
    settings,
  });

  const text = `Payment Captured for ${booking.bookingCode}: ${formatPaise(payment?.amountPaise ?? 0)}. Booking confirmed.`;

  return { subject, html, text };
}

export function buildOwnerPaymentFailedEmail(booking, payment, settings) {
  const rows = [
    { label: 'Booking Reference', value: booking.bookingCode },
    { label: 'Customer', value: `${booking.customer?.fullName} (${booking.customer?.mobile})` },
    { label: 'Attempted Amount', value: formatPaise(payment?.amountPaise ?? 0) },
    { label: 'Reason', value: payment?.failureReason || 'Payment failed' },
  ];

  const subject = `[Owner Alert] Customer Payment Failed — ${booking.bookingCode}`;
  const html = wrapViratPalaceHtml({
    eyebrow: 'Payment Failure Alert',
    heading: `Payment Failed on ${booking.bookingCode}`,
    greeting: 'Hello Owner,',
    introHtml: `An online advance payment attempt failed for customer booking hold <strong>${escapeHtml(booking.bookingCode)}</strong>.`,
    rows,
    settings,
  });

  const text = `Customer payment failed on ${booking.bookingCode}. Reason: ${payment?.failureReason || 'Payment failed'}`;

  return { subject, html, text };
}

export function buildOwnerNewMeetingRequestEmail(meeting, settings) {
  const rows = [
    { label: 'Meeting Reference', value: meeting.meetingCode },
    { label: 'Visitor Name', value: meeting.customerName },
    { label: 'Mobile', value: meeting.phone },
    { label: 'Email', value: meeting.email },
    { label: 'Purpose', value: meeting.purpose },
    { label: 'Preferred Date', value: formatIsoDateReadable(meeting.preferredDate) },
    { label: 'Preferred Slot', value: meeting.preferredTimeSlot },
  ];

  const subject = `[Owner Alert] New Meeting Request ${meeting.meetingCode} — ${meeting.customerName}`;
  const html = wrapViratPalaceHtml({
    eyebrow: 'New Site Visit Request',
    heading: `Meeting Request ${meeting.meetingCode}`,
    greeting: 'Hello Owner,',
    introHtml:
      'A prospective client submitted a new meeting request from the Schedule a Meeting page.',
    rows,
    calloutHtml: meeting.message
      ? `<strong>Visitor Message:</strong> ${escapeHtml(meeting.message)}`
      : 'Sign in to /admin/meetings to approve, reschedule, or decline this request.',
    settings,
  });

  const text = `New Meeting Request ${meeting.meetingCode} from ${meeting.customerName} (${meeting.phone}) on ${formatIsoDateReadable(meeting.preferredDate)} at ${meeting.preferredTimeSlot}.`;

  return { subject, html, text };
}

export function buildOwnerMeetingUpdatedEmail(meeting, settings) {
  const activeDate = meeting.scheduledDate || meeting.preferredDate;
  const activeSlot = meeting.scheduledTimeSlot || meeting.preferredTimeSlot;
  const rows = [
    { label: 'Meeting Reference', value: meeting.meetingCode },
    { label: 'Updated Status', value: meeting.status.toUpperCase() },
    { label: 'Visitor', value: `${meeting.customerName} (${meeting.phone})` },
    { label: 'Date & Slot', value: `${formatIsoDateReadable(activeDate)} (${activeSlot})` },
  ];

  const subject = `[Owner Record] Meeting ${meeting.meetingCode} ${meeting.status}`;
  const html = wrapViratPalaceHtml({
    eyebrow: 'Appointment Status Log',
    heading: `Meeting ${meeting.meetingCode} Marked ${meeting.status}`,
    greeting: 'Hello Owner,',
    introHtml: `Appointment <strong>${escapeHtml(meeting.meetingCode)}</strong> has been updated to <strong>${escapeHtml(meeting.status)}</strong>.`,
    rows,
    settings,
  });

  const text = `Meeting ${meeting.meetingCode} updated to ${meeting.status}.`;

  return { subject, html, text };
}
