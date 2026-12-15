import { describe, expect, it } from 'vitest';
import { formatPaiseToInr } from '../src/utils/formatCurrency';
import {
  buildMonthGrid,
  formatDisplayDate,
  getInclusiveDays,
} from '../src/utils/formatDate';
import { CONFIG_PENDING, VENUE_IDENTITY } from '../src/config/venueInfo';
import {
  customerBookingHoldSchema,
  publicMeetingCreateSchema,
} from '../src/validations/publicFormsSchema';

describe('Frontend Currency, Date, Config & Zod Schemas', () => {
  it('formats paise into Indian Rupee strings and returns null for unconfigured inputs', () => {
    expect(formatPaiseToInr(10000000)).toBe('₹1,00,000');
    expect(formatPaiseToInr(2500000)).toBe('₹25,000');
    expect(formatPaiseToInr(0)).toBe('₹0');
    expect(formatPaiseToInr(null)).toBeNull();
    expect(formatPaiseToInr(undefined)).toBeNull();
    expect(formatPaiseToInr(Number.NaN)).toBeNull();
  });

  it('keeps unconfigured business fields strictly unset rather than hardcoding fake contacts/prices', () => {
    expect(CONFIG_PENDING).toBe('To be configured by owner');
    expect(VENUE_IDENTITY.location.locality).toBe('Yaduvansh Nagar');
    expect(VENUE_IDENTITY.location.city).toBe('Shikohabad');
    expect(VENUE_IDENTITY.contact.phone).toBeNull();
    expect(VENUE_IDENTITY.contact.email).toBeNull();
    expect(VENUE_IDENTITY.contact.whatsapp).toBeNull();
    expect(VENUE_IDENTITY.specs.guestCapacity).toBeNull();
  });

  it('formats ISO dates and computes inclusive multi-day counts and calendar grids accurately', () => {
    expect(formatDisplayDate('2027-02-14')).toBe('14 Feb 2027');
    expect(formatDisplayDate('invalid')).toBe('');
    expect(getInclusiveDays('2027-02-14', '2027-02-14')).toBe(1);
    expect(getInclusiveDays('2027-02-14', '2027-02-16')).toBe(3);
    expect(getInclusiveDays('2027-02-16', '2027-02-14')).toBeNull();

    const feb2027 = buildMonthGrid(2027, 1); // February 2027 (28 days, starts Monday)
    const dayCells = feb2027.filter(Boolean);
    expect(dayCells.length).toBe(28);
    expect(dayCells[0].iso).toBe('2027-02-01');
    expect(dayCells[27].iso).toBe('2027-02-28');
  });

  it('validates booking hold payloads including Indian mobile, date order, and policy consent', () => {
    const valid = customerBookingHoldSchema.safeParse({
      eventId: '65f1a2b3c4d5e6f7a8b9c0d1',
      startDate: '2027-04-10',
      endDate: '2027-04-12',
      expectedGuests: '350',
      fullName: 'Rohan Sharma',
      mobile: '+91 9876543210',
      email: 'rohan@example.com',
      policyConsent: true,
    });
    expect(valid.success).toBe(true);

    const badFields = customerBookingHoldSchema.safeParse({
      eventId: '65f1a2b3c4d5e6f7a8b9c0d1',
      startDate: '2027-04-10',
      endDate: '2027-04-11',
      expectedGuests: '350',
      fullName: 'Rohan Sharma',
      mobile: '12345',
      email: 'not-an-email',
      policyConsent: false,
    });
    expect(badFields.success).toBe(false);
    const paths = badFields.error.issues.map((i) => i.path[0]);
    expect(paths).toContain('mobile');
    expect(paths).toContain('email');
    expect(paths).toContain('policyConsent');

    const badRange = customerBookingHoldSchema.safeParse({
      eventId: '65f1a2b3c4d5e6f7a8b9c0d1',
      startDate: '2027-04-12',
      endDate: '2027-04-10',
      expectedGuests: '350',
      fullName: 'Rohan Sharma',
      mobile: '9876543210',
      email: 'rohan@example.com',
      policyConsent: true,
    });
    expect(badRange.success).toBe(false);
    expect(badRange.error.issues.map((i) => i.path[0])).toContain('endDate');
  });

  it('validates public meeting scheduling requests', () => {
    const validMeeting = publicMeetingCreateSchema.safeParse({
      purpose: 'Venue Tour',
      preferredDate: '2027-05-01',
      preferredTimeSlot: '10:30 AM - 11:30 AM',
      customerName: 'Ananya Verma',
      phone: '9876543210',
      email: 'ananya@example.com',
      message: 'Lawn inspection',
    });
    expect(validMeeting.success).toBe(true);

    const missingSlot = publicMeetingCreateSchema.safeParse({
      purpose: 'Venue Tour',
      preferredDate: '2027-05-01',
      preferredTimeSlot: '',
      customerName: 'Ananya Verma',
      phone: '9876543210',
      email: 'ananya@example.com',
    });
    expect(missingSlot.success).toBe(false);
  });
});
