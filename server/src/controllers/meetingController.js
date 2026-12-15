import crypto from 'node:crypto';
import { buildMeetingSlotLockKey, Meeting } from '../models/Meeting.js';
import { Setting } from '../models/Setting.js';
import { AppError, asyncHandler } from '../middleware/errorMiddleware.js';
import { sendSuccess } from '../utils/apiResponse.js';
import {
  formatIstDateTime,
  getMaxAdvanceIstDate,
  getTodayIstDate,
  normalizeIndianMobile,
} from '../utils/dateAndMoneyUtils.js';
import { recordAudit } from '../services/auditService.js';
import {
  scheduleNotificationTask,
  sendMeetingCreatedNotifications,
  sendMeetingStatusNotifications,
} from '../services/emailService.js';

const MEETING_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function createRandomMeetingSuffix(length = 6) {
  const bytes = crypto.randomBytes(length);
  let out = '';
  for (let i = 0; i < length; i += 1) {
    out += MEETING_CODE_ALPHABET[bytes[i] % MEETING_CODE_ALPHABET.length];
  }
  return out;
}

async function generateUniqueMeetingCode() {
  const year = getTodayIstDate().slice(0, 4);
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const candidate = `MTG-${year}-${createRandomMeetingSuffix(6)}`;
    const exists = await Meeting.exists({ meetingCode: candidate });
    if (!exists) return candidate;
  }
  return `MTG-${year}-${Date.now().toString(36).toUpperCase()}`;
}

function serializeMeetingWithIst(meetingDoc) {
  const raw =
    typeof meetingDoc.toJSON === 'function' ? meetingDoc.toJSON() : meetingDoc;
  return {
    ...raw,
    createdAtIst: raw.createdAt ? formatIstDateTime(raw.createdAt) : null,
    updatedAtIst: raw.updatedAt ? formatIstDateTime(raw.updatedAt) : null,
  };
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export const getPublicAvailableMeetingSlots = asyncHandler(async (req, res) => {
  const { date } = req.query;

  const settings = await Setting.findOne({ key: 'main' });
  const configuredSlots = settings?.contact?.meetingTimeSlots || [];

  if (configuredSlots.length === 0) {
    return sendSuccess(res, {
      message: 'Meeting time slots are not yet configured by the owner.',
      data: {
        date,
        isConfigured: false,
        slots: [],
      },
    });
  }

  const occupiedMeetings = await Meeting.find({
    $or: [
      { status: { $in: ['approved', 'rescheduled'] }, scheduledDate: date },
      { status: 'pending', preferredDate: date },
    ],
  }).select('preferredTimeSlot scheduledTimeSlot status -_id');

  const occupiedSet = new Set();
  for (const m of occupiedMeetings) {
    if (
      (m.status === 'approved' || m.status === 'rescheduled') &&
      m.scheduledTimeSlot
    ) {
      occupiedSet.add(m.scheduledTimeSlot);
    } else if (m.status === 'pending' && m.preferredTimeSlot) {
      occupiedSet.add(m.preferredTimeSlot);
    }
  }

  const slots = configuredSlots.map((slotLabel) => ({
    slot: slotLabel,
    available: !occupiedSet.has(slotLabel),
  }));

  return sendSuccess(res, {
    message: 'Available meeting time slots retrieved.',
    data: {
      date,
      isConfigured: true,
      slots,
    },
  });
});

export const createPublicMeetingRequest = asyncHandler(async (req, res) => {
  const {
    customerName,
    phone,
    email,
    purpose,
    preferredDate,
    preferredTimeSlot,
    message,
  } = req.body;

  const todayIst = getTodayIstDate();
  if (preferredDate < todayIst) {
    throw new AppError(
      'Preferred meeting date cannot be in the past.',
      400,
      'PAST_DATE_NOT_ALLOWED'
    );
  }

  const settings = await Setting.findOne({ key: 'main' }).lean();
  const maxAdvanceMonths =
    settings?.bookingConfig?.maxBookingAdvanceMonths ?? 18;
  const maxAdvanceDate = getMaxAdvanceIstDate(maxAdvanceMonths);

  if (preferredDate > maxAdvanceDate) {
    throw new AppError(
      `Venue meetings can be scheduled up to ${maxAdvanceMonths} months in advance (until ${maxAdvanceDate}).`,
      400,
      'ADVANCE_WINDOW_EXCEEDED'
    );
  }

  const configuredSlots = settings?.contact?.meetingTimeSlots || [];
  if (configuredSlots.length === 0) {
    throw new AppError(
      'Official visiting time slots are to be configured by the venue owner. Please contact Virat Palace directly.',
      422,
      'MEETING_SLOTS_NOT_CONFIGURED'
    );
  }

  if (!configuredSlots.includes(preferredTimeSlot)) {
    throw new AppError(
      'Selected time slot is not among the configured visiting hours.',
      400,
      'INVALID_MEETING_TIME_SLOT'
    );
  }

  const normalizedPhone = normalizeIndianMobile(phone);
  const normalizedEmail = email.trim().toLowerCase();

  await Meeting.createIndexes();

  // Block duplicate active pending submissions from the same visitor for the same date & slot
  const duplicatePending = await Meeting.exists({
    status: 'pending',
    preferredDate,
    preferredTimeSlot,
    $or: [{ email: normalizedEmail }, { phone: normalizedPhone }],
  });

  if (duplicatePending) {
    throw new AppError(
      'You already have a pending meeting request for this date and time slot.',
      409,
      'DUPLICATE_MEETING_REQUEST'
    );
  }

  // Block ANY other visitor from requesting a slot already occupied by a pending, approved, or rescheduled meeting
  const slotOccupied = await Meeting.exists({
    $or: [
      {
        status: { $in: ['approved', 'rescheduled'] },
        scheduledDate: preferredDate,
        scheduledTimeSlot: preferredTimeSlot,
      },
      {
        status: 'pending',
        preferredDate,
        preferredTimeSlot,
      },
    ],
  });

  if (slotOccupied) {
    throw new AppError(
      `Time slot "${preferredTimeSlot}" on ${preferredDate} is already reserved. Please select another available slot.`,
      409,
      'MEETING_SLOT_CONFLICT'
    );
  }

  const meetingCode = await generateUniqueMeetingCode();
  const slotLockKey = buildMeetingSlotLockKey(preferredDate, preferredTimeSlot);

  let created;
  try {
    created = await Meeting.create({
      meetingCode,
      customerName: customerName.trim(),
      phone: normalizedPhone,
      email: normalizedEmail,
      purpose,
      preferredDate,
      preferredTimeSlot,
      activeSlotLockKey: slotLockKey,
      message: (message || '').trim(),
      status: 'pending',
    });
  } catch (err) {
    if (err?.code === 11000 && !err?.keyPattern?.meetingCode) {
      throw new AppError(
        `Time slot "${preferredTimeSlot}" on ${preferredDate} is already reserved. Please select another available slot.`,
        409,
        'MEETING_SLOT_CONFLICT'
      );
    }
    throw err;
  }

  await recordAudit({
    req,
    actorType: 'public_request',
    action: 'MEETING_REQUEST_CREATED',
    entityType: 'meeting',
    entityId: created._id,
    summary: `Customer requested venue meeting ${created.meetingCode} (${created.purpose}) on ${created.preferredDate} (${created.preferredTimeSlot}).`,
    metadata: {
      meetingCode: created.meetingCode,
      purpose: created.purpose,
      preferredDate: created.preferredDate,
      preferredTimeSlot: created.preferredTimeSlot,
    },
  });

  await scheduleNotificationTask(() => sendMeetingCreatedNotifications(created));

  return sendSuccess(res, {
    statusCode: 201,
    message:
      'Meeting request submitted successfully. Our team will confirm your appointment shortly.',
    data: {
      meeting: serializeMeetingWithIst(created),
    },
  });
});

export const listAdminMeetings = asyncHandler(async (req, res) => {
  const { status, date, search, page, limit } = req.query;
  const conditions = [];

  if (status) conditions.push({ status });
  if (date) {
    conditions.push({
      $or: [{ preferredDate: date }, { scheduledDate: date }],
    });
  }
  if (search) {
    const rx = new RegExp(escapeRegex(search), 'i');
    conditions.push({
      $or: [
        { meetingCode: rx },
        { customerName: rx },
        { phone: rx },
        { email: rx },
        { purpose: rx },
      ],
    });
  }

  const filter = conditions.length > 0 ? { $and: conditions } : {};
  const skip = (page - 1) * limit;

  const [meetings, total] = await Promise.all([
    Meeting.find(filter)
      .sort({ preferredDate: 1, createdAt: -1 })
      .skip(skip)
      .limit(limit),
    Meeting.countDocuments(filter),
  ]);

  return sendSuccess(res, {
    message: 'Meeting requests retrieved.',
    data: {
      meetings: meetings.map((m) => ({
        ...m.toJSON(),
        createdAtIst: formatIstDateTime(m.createdAt),
      })),
    },
    meta: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  });
});

export const updateMeetingStatus = asyncHandler(async (req, res) => {
  const meeting = await Meeting.findById(req.params.id);
  if (!meeting) {
    throw new AppError('Meeting request not found.', 404, 'MEETING_NOT_FOUND');
  }

  const {
    status,
    scheduledDate,
    scheduledTimeSlot,
    rejectionReason,
    ownerNotes,
  } = req.body;

  // Guard against invalid terminal or duplicate state transitions
  if (meeting.status === 'completed' || meeting.status === 'cancelled') {
    throw new AppError(
      `Cannot transition a ${meeting.status} meeting to ${status}.`,
      400,
      'INVALID_MEETING_TRANSITION'
    );
  }

  if (
    status === 'completed' &&
    meeting.status !== 'approved' &&
    meeting.status !== 'rescheduled'
  ) {
    throw new AppError(
      'Only approved or rescheduled meetings can be marked as completed.',
      400,
      'INVALID_MEETING_TRANSITION'
    );
  }

  if (
    status === 'rejected' &&
    (meeting.status === 'approved' || meeting.status === 'rescheduled')
  ) {
    throw new AppError(
      'Approved or rescheduled meetings cannot be rejected; cancel or reschedule instead.',
      400,
      'INVALID_MEETING_TRANSITION'
    );
  }

  if (
    meeting.status === status &&
    (status !== 'rescheduled' ||
      (scheduledDate === meeting.scheduledDate &&
        scheduledTimeSlot === meeting.scheduledTimeSlot))
  ) {
    throw new AppError(
      `Meeting is already ${status}.`,
      400,
      'DUPLICATE_STATUS_TRANSITION'
    );
  }

  if (status === 'approved' || status === 'rescheduled') {
    await Meeting.createIndexes();
    const targetDate =
      status === 'rescheduled'
        ? scheduledDate
        : scheduledDate || meeting.scheduledDate || meeting.preferredDate;
    const targetSlot =
      status === 'rescheduled'
        ? scheduledTimeSlot
        : scheduledTimeSlot ||
          meeting.scheduledTimeSlot ||
          meeting.preferredTimeSlot;

    if (status === 'rescheduled' && targetDate < getTodayIstDate()) {
      throw new AppError(
        'Rescheduled meeting date cannot be in the past.',
        400,
        'PAST_DATE_NOT_ALLOWED'
      );
    }

    const conflict = await Meeting.exists({
      _id: { $ne: meeting._id },
      status: { $in: ['approved', 'rescheduled'] },
      scheduledDate: targetDate,
      scheduledTimeSlot: targetSlot,
    });

    if (conflict) {
      throw new AppError(
        `Time slot "${targetSlot}" on ${targetDate} already has an approved or rescheduled appointment.`,
        409,
        'MEETING_SLOT_CONFLICT'
      );
    }

    meeting.scheduledDate = targetDate;
    meeting.scheduledTimeSlot = targetSlot;
    meeting.activeSlotLockKey = buildMeetingSlotLockKey(targetDate, targetSlot);
  } else if (status === 'rejected' || status === 'cancelled' || status === 'completed') {
    if (status === 'rejected' || status === 'cancelled') {
      meeting.scheduledDate = null;
      meeting.scheduledTimeSlot = null;
    }
    meeting.activeSlotLockKey = null;
  }

  meeting.status = status;
  if (rejectionReason !== undefined) meeting.rejectionReason = rejectionReason;
  if (ownerNotes !== undefined) meeting.ownerNotes = ownerNotes;

  try {
    await meeting.save();
  } catch (err) {
    if (err?.code === 11000) {
      throw new AppError(
        'Selected date and time slot is already occupied by another appointment.',
        409,
        'MEETING_SLOT_CONFLICT'
      );
    }
    throw err;
  }

  await recordAudit({
    req,
    action: `MEETING_${status.toUpperCase()}`,
    entityType: 'meeting',
    entityId: meeting._id,
    summary: `Updated meeting ${meeting.meetingCode} status to ${status}.`,
  });

  await scheduleNotificationTask(() => sendMeetingStatusNotifications(meeting));

  return sendSuccess(res, {
    message: `Meeting status updated to ${status}.`,
    data: { meeting: serializeMeetingWithIst(meeting) },
  });
});
