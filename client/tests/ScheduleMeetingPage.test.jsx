import { describe, expect, it, vi, beforeEach } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import ScheduleMeetingPage from '../src/pages/public/ScheduleMeetingPage';

const mockFetchAvailableMeetingSlots = vi.fn();
const mockCreatePublicMeetingRequest = vi.fn();

vi.mock('../src/context/VenueDataContext', () => ({
  useVenueData: () => ({
    venue: {
      name: 'Virat Palace',
      location: {
        locality: 'Yaduvansh Nagar',
        city: 'Shikohabad',
        state: 'Uttar Pradesh',
        country: 'India',
        fullAddress: 'Yaduvansh Nagar, Shikohabad, Uttar Pradesh, India',
      },
      contact: {
        phone: '+91 9876543210',
        email: 'owner@viratpalace.test',
        visitingHours: 'Daily 10 AM - 6 PM',
      },
      bookingConfig: {
        maxBookingAdvanceMonths: 18,
      },
    },
  }),
}));

vi.mock('../src/services/publicService', () => ({
  fetchAvailableMeetingSlots: (...args) => mockFetchAvailableMeetingSlots(...args),
  createPublicMeetingRequest: (...args) => mockCreatePublicMeetingRequest(...args),
}));

describe('ScheduleMeetingPage workflow & validation', () => {
  beforeEach(() => {
    window.scrollTo = vi.fn();
    mockFetchAvailableMeetingSlots.mockReset();
    mockCreatePublicMeetingRequest.mockReset();
  });

  it('loads configured slots, enforces slot & customer validation, and displays MTG reference after submission', async () => {
    mockFetchAvailableMeetingSlots.mockResolvedValue({
      isConfigured: true,
      slots: [
        { slot: '10:00 AM - 11:00 AM', available: true },
        { slot: '04:00 PM - 05:00 PM', available: false },
      ],
    });
    mockCreatePublicMeetingRequest.mockResolvedValue({
      _id: 'mtg-1',
      meetingCode: 'MTG-2026-VISIT1',
      purpose: 'Venue Tour',
      preferredDate: '2026-12-20',
      preferredTimeSlot: '10:00 AM - 11:00 AM',
      customerName: 'Anjali Verma',
      email: 'anjali@example.com',
      status: 'pending',
    });

    render(
      <MemoryRouter>
        <ScheduleMeetingPage />
      </MemoryRouter>
    );

    const availableSlotBtn = await screen.findByRole('radio', {
      name: /10:00 AM - 11:00 AM/i,
    });
    expect(availableSlotBtn).toBeEnabled();
    expect(
      screen.getByRole('radio', { name: /04:00 PM - 05:00 PM/i })
    ).toBeDisabled();

    // Submit empty form without slot -> field-level validation errors appear
    fireEvent.click(
      screen.getByRole('button', { name: /Request Meeting Appointment/i })
    );
    expect(
      await screen.findByText(/Please select an available visiting time slot/i)
    ).toBeInTheDocument();
    expect(screen.getByText(/Name must be at least 2 characters/i)).toBeInTheDocument();
    expect(screen.getByText(/Phone number is required/i)).toBeInTheDocument();
    expect(screen.getByText(/Email address is required/i)).toBeInTheDocument();
    expect(mockCreatePublicMeetingRequest).not.toHaveBeenCalled();

    // Select slot and fill valid customer details
    fireEvent.click(availableSlotBtn);
    fireEvent.change(screen.getByLabelText(/Full Name \*/i), {
      target: { value: 'Anjali Verma' },
    });
    fireEvent.change(screen.getByLabelText(/Mobile Number \*/i), {
      target: { value: '9876543210' },
    });
    fireEvent.change(screen.getByLabelText(/Email Address \*/i), {
      target: { value: 'anjali@example.com' },
    });

    fireEvent.click(
      screen.getByRole('button', { name: /Request Meeting Appointment/i })
    );

    await waitFor(() => {
      expect(mockCreatePublicMeetingRequest).toHaveBeenCalledTimes(1);
    });
    expect(
      await screen.findByText(/Meeting Request Submitted/i)
    ).toBeInTheDocument();
    expect(screen.getByText('MTG-2026-VISIT1')).toBeInTheDocument();
    expect(
      screen.getAllByText(/Pending Owner Approval/i).length
    ).toBeGreaterThanOrEqual(1);
  });

  it('clears submitting loading state and shows error alert when submission fails', async () => {
    mockFetchAvailableMeetingSlots.mockResolvedValue({
      isConfigured: true,
      slots: [{ slot: '10:00 AM - 11:00 AM', available: true }],
    });
    mockCreatePublicMeetingRequest.mockRejectedValue(
      new Error('Server timeout while saving meeting.')
    );

    render(
      <MemoryRouter>
        <ScheduleMeetingPage />
      </MemoryRouter>
    );

    fireEvent.click(
      await screen.findByRole('radio', { name: /10:00 AM - 11:00 AM/i })
    );
    fireEvent.change(screen.getByLabelText(/Full Name \*/i), {
      target: { value: 'Anjali Verma' },
    });
    fireEvent.change(screen.getByLabelText(/Mobile Number \*/i), {
      target: { value: '9876543210' },
    });
    fireEvent.change(screen.getByLabelText(/Email Address \*/i), {
      target: { value: 'anjali@example.com' },
    });

    const submitBtn = screen.getByRole('button', {
      name: /Request Meeting Appointment/i,
    });
    fireEvent.click(submitBtn);

    expect(
      await screen.findByText(/Server timeout while saving meeting/i)
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /Request Meeting Appointment/i })
    ).toBeEnabled();
  });
});
