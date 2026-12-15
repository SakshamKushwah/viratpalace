import { describe, expect, it } from 'vitest';
import {
  addDaysToIsoDate,
  buildMonthGrid,
  formatDisplayDate,
  formatIsoTimestampToDisplayDate,
  getInclusiveDays,
  getMaxAdvanceIsoDate,
  getMinBookingIsoDate,
  getTodayIsoIst,
  parseIsoDate,
} from '../src/utils/formatDate';

describe('Asia/Kolkata (IST) Date Utilities & Boundary Arithmetic', () => {
  it('computes today in Asia/Kolkata accurately across UTC midnight boundaries regardless of local offset', () => {
    // 2026-06-15T18:29:59Z == 2026-06-15 23:59:59 IST
    const beforeIstMidnight = new Date('2026-06-15T18:29:59.000Z');
    // 2026-06-15T18:30:01Z == 2026-06-16 00:00:01 IST
    const afterIstMidnight = new Date('2026-06-15T18:30:01.000Z');

    expect(getTodayIsoIst(beforeIstMidnight)).toBe('2026-06-15');
    expect(getTodayIsoIst(afterIstMidnight)).toBe('2026-06-16');

    expect(getMinBookingIsoDate(10, beforeIstMidnight)).toBe('2026-06-25');
    expect(getMinBookingIsoDate(10, afterIstMidnight)).toBe('2026-06-26');
  });

  it('handles leap day 2028-02-29, non-leap 2027-02-28, month clamping, and US DST dates using pure UTC arithmetic', () => {
    // Leap year 2028
    expect(addDaysToIsoDate('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDaysToIsoDate('2028-02-29', 1)).toBe('2028-03-01');
    expect(getInclusiveDays('2028-02-28', '2028-03-01')).toBe(3);

    // Non-leap year 2027
    expect(addDaysToIsoDate('2027-02-28', 1)).toBe('2027-03-01');
    expect(getInclusiveDays('2027-02-28', '2027-03-01')).toBe(2);

    // Invalid calendar dates rejected cleanly
    expect(parseIsoDate('2027-02-29')).toBeNull();
    expect(parseIsoDate('2028-02-29')).not.toBeNull();

    // Max advance 18-month month-end clamping into leap vs non-leap Feb
    expect(getMaxAdvanceIsoDate(18, new Date('2026-08-31T10:00:00.000Z'))).toBe(
      '2028-02-29'
    );
    expect(getMaxAdvanceIsoDate(18, new Date('2025-08-31T10:00:00.000Z'))).toBe(
      '2027-02-28'
    );

    // US Spring-forward DST weekend (2026-03-08) must never duplicate or drop a day
    expect(addDaysToIsoDate('2026-03-07', 2)).toBe('2026-03-09');
    expect(getInclusiveDays('2026-03-07', '2026-03-10')).toBe(4);
  });

  it('formats timestamps in Asia/Kolkata and constructs accurate UTC calendar grids', () => {
    // 2026-04-12T19:00:00Z is 2026-04-13 00:30 IST -> must format as 13 Apr 2026
    expect(formatIsoTimestampToDisplayDate('2026-04-12T19:00:00.000Z')).toBe(
      '13 Apr 2026'
    );
    expect(formatDisplayDate('2028-02-29')).toBe('29 Feb 2028');

    const feb2028 = buildMonthGrid(2028, 1).filter(Boolean);
    expect(feb2028.length).toBe(29);
    expect(feb2028[28].iso).toBe('2028-02-29');
  });
});
