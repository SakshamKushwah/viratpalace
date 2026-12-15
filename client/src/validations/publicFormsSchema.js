import { z } from 'zod';

const normalizeIndianPhone = (raw) =>
  String(raw || '')
    .replace(/[\s\-()]/g, '')
    .replace(/^(\+91|91)/, '');

const indianMobileSchema = z
  .string()
  .trim()
  .min(1, 'Phone number is required.')
  .refine(
    (val) => /^[6-9]\d{9}$/.test(normalizeIndianPhone(val)),
    'Enter a valid 10-digit Indian mobile number.'
  );

export const bookingPreviewSchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(2, 'Full name must be at least 2 characters.')
      .max(100, 'Full name cannot exceed 100 characters.'),
    mobile: indianMobileSchema,
    email: z
      .string()
      .trim()
      .min(1, 'Email address is required.')
      .email('Enter a valid email address.')
      .max(150, 'Email cannot exceed 150 characters.'),
    eventSlug: z.string().min(1, 'Please select an event type.'),
    startDate: z.string().min(1, 'Please select a start date on the calendar.'),
    endDate: z.string().min(1, 'Please select an end date.'),
    expectedGuests: z
      .string()
      .trim()
      .min(1, 'Expected number of guests is required.')
      .refine((val) => {
        const num = Number(val);
        return Number.isInteger(num) && num >= 1;
      }, 'Guest count must be a whole number of at least 1.'),
    additionalRequirements: z
      .string()
      .max(1000, 'Requirements cannot exceed 1000 characters.')
      .optional(),
  })
  .refine((data) => !data.startDate || !data.endDate || data.endDate >= data.startDate, {
    message: 'End date must be on or after the start date.',
    path: ['endDate'],
  });

export const customerBookingHoldSchema = z
  .object({
    eventId: z.string().min(1, 'Please select a celebration event category.'),
    startDate: z
      .string()
      .min(1, 'Please select an event start date on the calendar.'),
    endDate: z.string().min(1, 'Please select an event end date.'),
    expectedGuests: z
      .string()
      .trim()
      .min(1, 'Expected number of guests is required.')
      .refine((val) => {
        const num = Number(val);
        return Number.isInteger(num) && num >= 1 && num <= 10000;
      }, 'Guest count must be a whole number between 1 and 10,000.'),
    fullName: z
      .string()
      .trim()
      .min(2, 'Full name must be at least 2 characters.')
      .max(100, 'Full name cannot exceed 100 characters.'),
    mobile: indianMobileSchema,
    email: z
      .string()
      .trim()
      .min(1, 'Email address is required.')
      .email('Enter a valid email address.')
      .max(150, 'Email cannot exceed 150 characters.'),
    additionalRequirements: z
      .string()
      .max(1000, 'Requirements cannot exceed 1000 characters.')
      .optional(),
    customerMessage: z
      .string()
      .max(1000, 'Message cannot exceed 1000 characters.')
      .optional(),
    policyConsent: z.literal(true, {
      errorMap: () => ({
        message:
          'Please acknowledge the venue Terms & Cancellation Policy before reserving dates.',
      }),
    }),
  })
  .refine(
    (data) =>
      !data.startDate || !data.endDate || data.endDate >= data.startDate,
    {
      message: 'End date must be on or after the start date.',
      path: ['endDate'],
    }
  );

export const publicMeetingCreateSchema = z.object({
  purpose: z.string().min(1, 'Please select a meeting purpose.'),
  preferredDate: z.string().min(1, 'Please choose a preferred meeting date.'),
  preferredTimeSlot: z
    .string()
    .min(1, 'Please select an available visiting time slot.'),
  customerName: z
    .string()
    .trim()
    .min(2, 'Name must be at least 2 characters.')
    .max(100, 'Name cannot exceed 100 characters.'),
  phone: indianMobileSchema,
  email: z
    .string()
    .trim()
    .min(1, 'Email address is required.')
    .email('Enter a valid email address.'),
  message: z
    .string()
    .max(1000, 'Message cannot exceed 1000 characters.')
    .optional(),
});

export const meetingPreviewSchema = publicMeetingCreateSchema;

export const contactEnquirySchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Your name must be at least 2 characters.')
    .max(100, 'Name cannot exceed 100 characters.'),
  phone: indianMobileSchema,
  email: z
    .string()
    .trim()
    .min(1, 'Email address is required.')
    .email('Enter a valid email address.'),
  subject: z
    .string()
    .trim()
    .min(3, 'Subject must be at least 3 characters.')
    .max(150, 'Subject cannot exceed 150 characters.'),
  message: z
    .string()
    .trim()
    .min(10, 'Please enter at least 10 characters in your message.')
    .max(1000, 'Message cannot exceed 1000 characters.'),
});

export function extractFieldErrors(zodError) {
  const errors = {};
  for (const issue of zodError.issues) {
    const key = issue.path[0];
    if (key && !errors[key]) {
      errors[key] = issue.message;
    }
  }
  return errors;
}
