import { Event } from '../models/Event.js';
import { Booking } from '../models/Booking.js';
import { AppError, asyncHandler } from '../middleware/errorMiddleware.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { paiseToRupees } from '../utils/dateAndMoneyUtils.js';
import { recordAudit } from '../services/auditService.js';
import { destroyCloudinaryAssetSafely } from '../services/cloudinaryService.js';

function formatPublicEvent(doc) {
  return {
    id: doc._id,
    name: doc.name,
    slug: doc.slug,
    eyebrow: doc.eyebrow,
    description: doc.description,
    highlights: doc.highlights,
    basePricePaise: doc.isPriceConfigured ? doc.basePricePaise : null,
    basePriceRupees: doc.isPriceConfigured
      ? paiseToRupees(doc.basePricePaise)
      : null,
    isPriceConfigured: doc.isPriceConfigured,
    defaultCapacity: doc.defaultCapacity,
    coverImageUrl: doc.coverImageUrl,
    displayOrder: doc.displayOrder,
  };
}

export const listPublicEvents = asyncHandler(async (_req, res) => {
  const events = await Event.find({ isActive: true }).sort({
    displayOrder: 1,
    name: 1,
  });

  return sendSuccess(res, {
    message: 'Active event categories retrieved.',
    data: {
      events: events.map(formatPublicEvent),
    },
  });
});

export const listAdminEvents = asyncHandler(async (_req, res) => {
  const events = await Event.find().sort({ displayOrder: 1, createdAt: 1 });
  return sendSuccess(res, {
    message: 'All event categories retrieved.',
    data: { events },
  });
});

export const createEvent = asyncHandler(async (req, res) => {
  const payload = { ...req.body };
  if (payload.basePricePaise !== undefined && payload.basePricePaise !== null) {
    payload.isPriceConfigured = payload.isPriceConfigured ?? true;
  } else {
    payload.isPriceConfigured = false;
  }

  const created = await Event.create(payload);

  await recordAudit({
    req,
    action: 'EVENT_CREATED',
    entityType: 'event',
    entityId: created._id,
    summary: `Created event category "${created.name}".`,
  });

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Event category created.',
    data: { event: created },
  });
});

export const updateEvent = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const existing = await Event.findById(id);
  if (!existing) {
    throw new AppError('Event category not found.', 404, 'EVENT_NOT_FOUND');
  }

  const previousPublicId = existing.coverImagePublicId;
  const updates = { ...req.body };
  if (updates.basePricePaise === null) {
    updates.isPriceConfigured = false;
  }
  Object.assign(existing, updates);
  await existing.save();

  if (previousPublicId && previousPublicId !== existing.coverImagePublicId) {
    await destroyCloudinaryAssetSafely(previousPublicId);
  }

  await recordAudit({
    req,
    action: 'EVENT_UPDATED',
    entityType: 'event',
    entityId: existing._id,
    summary: `Updated event category "${existing.name}".`,
  });

  return sendSuccess(res, {
    message: 'Event category updated.',
    data: { event: existing },
  });
});

export const deleteEvent = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const activeBookingRef = await Booking.exists({
    eventId: id,
    status: { $in: ['pending_hold', 'confirmed'] },
  });

  if (activeBookingRef) {
    throw new AppError(
      'Cannot delete an event category referenced by active bookings. Deactivate it instead.',
      409,
      'EVENT_IN_USE'
    );
  }

  const deleted = await Event.findByIdAndDelete(id);
  if (!deleted) {
    throw new AppError('Event category not found.', 404, 'EVENT_NOT_FOUND');
  }

  if (deleted.coverImagePublicId) {
    await destroyCloudinaryAssetSafely(deleted.coverImagePublicId);
  }

  await recordAudit({
    req,
    action: 'EVENT_DELETED',
    entityType: 'event',
    entityId: id,
    summary: `Deleted event category "${deleted.name}".`,
  });

  return sendSuccess(res, {
    message: 'Event category deleted.',
  });
});
