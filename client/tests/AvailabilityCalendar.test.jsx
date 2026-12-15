import { useState } from 'react';
import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import AvailabilityCalendar from '../src/components/calendar/AvailabilityCalendar';
import { addDaysToIsoDate, getTodayIsoLocal } from '../src/utils/formatDate';

const mockFetchMonthlyAvailability = vi.fn();

vi.mock('../src/context/VenueDataContext', () => ({
  useVenueData: () => ({ dbConnected: true }),
}));

vi.mock('../src/services/publicService', () => ({
  fetchMonthlyAvailability: (...args) => mockFetchMonthlyAvailability(...args),
}));

function pad2(n) {
  return String(n).padStart(2, '0');
}

describe('AvailabilityCalendar component', () => {
  beforeEach(() => {
    mockFetchMonthlyAvailability.mockReset();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('disables booked, temporary_hold, and blocked dates, enforces min/max booking windows, and notifies parent when Dismiss is clicked', async () => {
    vi.useFakeTimers({
      now: new Date('2027-06-05T10:00:00.000Z'),
      toFake: ['Date'],
    });

    const targetMonthPrefix = '2027-08';
    const day10 = `${targetMonthPrefix}-10`;
    const day11 = `${targetMonthPrefix}-11`;
    const day12 = `${targetMonthPrefix}-12`;
    const day13 = `${targetMonthPrefix}-13`;
    const day15 = `${targetMonthPrefix}-15`;
    const day16 = `${targetMonthPrefix}-16`;

    mockFetchMonthlyAvailability.mockImplementation(async (requestedMonth) => {
      if (requestedMonth === targetMonthPrefix) {
        return {
          statusMap: {
            [day11]: 'booked',
            [day12]: 'temporary_hold',
            [day13]: 'blocked',
          },
        };
      }
      return { statusMap: {} };
    });

    const selectedHistory = [];
    const conflictHistory = [];

    function Harness() {
      const [range, setRange] = useState({ start: '', end: '' });
      return (
        <AvailabilityCalendar
          startDate={range.start}
          endDate={range.end}
          minBookingDate={addDaysToIsoDate(getTodayIsoLocal(), 10)}
          maxBookingDate={`${targetMonthPrefix}-20`}
          onSelectRange={(s, e) => {
            selectedHistory.push([s, e]);
            setRange({ start: s, end: e });
          }}
          onRangeConflict={(c) => conflictHistory.push(c)}
        />
      );
    }

    render(<AvailabilityCalendarHarness Harness={Harness} />);

    // Advance from June 2027 to August 2027
    const nextBtn = screen.getByRole('button', { name: 'Next month' });
    fireEvent.click(nextBtn);
    fireEvent.click(nextBtn);

    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: /\(booked\)/i })
      ).toBeDisabled();
    });

    expect(
      screen.getByRole('button', { name: /\(temporary hold\)/i })
    ).toBeDisabled();
    expect(screen.getByRole('button', { name: /\(blocked\)/i })).toBeDisabled();
    expect(
      screen.getByRole('button', {
        name: /22 .*Beyond maximum advance booking window/i,
      })
    ).toBeDisabled();

    // Click day 10 -> click day 15 spanning unavailable dates 11..13
    fireEvent.click(screen.getByRole('button', { name: /10 .* \(Selectable\)/i }));
    fireEvent.click(screen.getByRole('button', { name: /15 .* \(Selectable\)/i }));

    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent(/Cannot select/i);
    expect(
      conflictHistory[conflictHistory.length - 1]?.conflictingDates?.length
    ).toBe(3);

    // Clicking Dismiss clears BOTH internal alert AND notifies parent with null
    fireEvent.click(screen.getByRole('button', { name: /Dismiss/i }));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(conflictHistory[conflictHistory.length - 1]).toBeNull();

    // Recover immediately without refresh
    fireEvent.click(screen.getByRole('button', { name: /Clear/i }));
    fireEvent.click(screen.getByRole('button', { name: /15 .* \(Selectable\)/i }));
    fireEvent.click(screen.getByRole('button', { name: /16 .* \(Selectable\)/i }));
    expect(selectedHistory[selectedHistory.length - 1]).toEqual([day15, day16]);
  });

  it('deterministically disables in-month dates inside the 10-day notice window and works across month boundaries', async () => {
    mockFetchMonthlyAvailability.mockResolvedValue({ statusMap: {} });

    // Case A: Mid-month IST (2027-06-05 -> minDate 2027-06-15): June 6..14 must be disabled
    vi.useFakeTimers({
      now: new Date('2027-06-05T10:00:00.000Z'),
      toFake: ['Date'],
    });
    const { unmount } = render(
      <AvailabilityCalendar
        startDate=""
        endDate=""
        minBookingDate="2027-06-15"
        onSelectRange={vi.fn()}
      />
    );

    await waitFor(() => {
      const noticeBtns = screen.getAllByRole('button', {
        name: /Within minimum advance notice window/i,
      });
      // June 5 through June 14 (10 consecutive notice-period days: 5..14) must be disabled
      expect(noticeBtns.length).toBe(10);
      noticeBtns.forEach((btn) => expect(btn).toBeDisabled());
    });
    expect(
      screen.getByRole('button', { name: /15 Jun 2027 \(Selectable\)/i })
    ).toBeEnabled();

    unmount();

    // Case B: Month-boundary rollover (2027-06-25 -> minDate 2027-07-05): opens directly on July 2027 with July 1..4 disabled!
    vi.useFakeTimers({
      now: new Date('2027-06-25T10:00:00.000Z'),
      toFake: ['Date'],
    });
    render(
      <AvailabilityCalendar
        startDate=""
        endDate=""
        minBookingDate="2027-07-05"
        onSelectRange={vi.fn()}
      />
    );

    await waitFor(() => {
      expect(screen.getByText('July 2027')).toBeInTheDocument();
      const julyNoticeBtns = screen.getAllByRole('button', {
        name: /Within minimum advance notice window/i,
      });
      expect(julyNoticeBtns.length).toBe(4);
      julyNoticeBtns.forEach((btn) => expect(btn).toBeDisabled());
    });
    expect(screen.getByRole('button', { name: 'Previous month' })).toBeDisabled();
    expect(
      screen.getByRole('button', { name: /05 Jul 2027 \(Selectable\)/i })
    ).toBeEnabled();
  });
});

function AvailabilityCalendarHarness({ Harness }) {
  return <Harness />;
}
