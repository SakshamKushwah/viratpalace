import { useState } from 'react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import AvailabilityCalendar from '../src/components/calendar/AvailabilityCalendar';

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

  it('disables booked, temporary_hold, and blocked dates and blocks conflict-spanning ranges', async () => {
    // Move to next month so all days 1..28 are guaranteed future dates
    const now = new Date();
    const target = new Date(now.getFullYear(), now.getMonth() + 1, 1);
    const year = target.getFullYear();
    const month = target.getMonth() + 1;
    const prefix = `${year}-${pad2(month)}`;

    const day10 = `${prefix}-10`;
    const day11 = `${prefix}-11`;
    const day12 = `${prefix}-12`;
    const day13 = `${prefix}-13`;
    const day15 = `${prefix}-15`;

    mockFetchMonthlyAvailability.mockImplementation(async (requestedMonth) => {
      if (requestedMonth === prefix) {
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

    function Harness() {
      const [range, setRange] = useState({ start: '', end: '' });
      return (
        <AvailabilityCalendar
          startDate={range.start}
          endDate={range.end}
          onSelectRange={(s, e) => {
            selectedHistory.push([s, e]);
            setRange({ start: s, end: e });
          }}
        />
      );
    }

    render(<AvailabilityCalendarHarness Harness={Harness} />);

    // Advance one month forward so all dates in `prefix` are selectable
    const nextBtn = screen.getByRole('button', { name: 'Next month' });
    fireEvent.click(nextBtn);

    // Wait for statusMap locks to render
    await waitFor(() => {
      const bookedBtn = screen.getByRole('button', { name: /\(booked\)/i });
      expect(bookedBtn).toBeDisabled();
    });

    expect(
      screen.getByRole('button', { name: /\(temporary hold\)/i })
    ).toBeDisabled();
    expect(screen.getByRole('button', { name: /\(blocked\)/i })).toBeDisabled();

    // Select day 10 (available)
    const btn10 = screen.getByRole('button', { name: /10 .* \(Selectable\)/i });
    fireEvent.click(btn10);
    expect(selectedHistory[selectedHistory.length - 1]).toEqual([day10, day10]);

    // Attempt to extend to day 15 across booked/held/blocked dates (days 11-13)
    const btn15 = screen.getByRole('button', { name: /15 .* \(Selectable\)/i });
    fireEvent.click(btn15);

    // Calendar must reject the conflicting span [day10..day15] and reset start to day15 instead
    expect(selectedHistory[selectedHistory.length - 1]).toEqual([day15, day15]);

    // Extending to an adjacent clean date (day 16) succeeds cleanly
    const day16 = `${prefix}-16`;
    const btn16 = screen.getByRole('button', { name: /16 .* \(Selectable\)/i });
    fireEvent.click(btn16);
    expect(selectedHistory[selectedHistory.length - 1]).toEqual([day15, day16]);
  });
});

function AvailabilityCalendarHarness({ Harness }) {
  return <Harness />;
}
