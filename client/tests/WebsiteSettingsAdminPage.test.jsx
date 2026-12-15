import { describe, expect, it, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import WebsiteSettingsAdminPage from '../src/pages/admin/WebsiteSettingsAdminPage';

const mockFetchAdminSettings = vi.fn();
const mockUpdateAdminSettings = vi.fn();
const mockRefreshVenueData = vi.fn();

vi.mock('../src/context/VenueDataContext', () => ({
  useVenueData: () => ({
    refreshVenueData: mockRefreshVenueData,
  }),
}));

vi.mock('../src/services/adminService', () => ({
  fetchAdminSettings: (...args) => mockFetchAdminSettings(...args),
  updateAdminSettings: (...args) => mockUpdateAdminSettings(...args),
}));

vi.mock('../src/components/admin/ImageUploadField', () => ({
  default: () => <div data-testid="mock-image-upload-field" />,
}));

const baseSettings = {
  venueName: 'Virat Palace',
  tagline: 'Where Every Celebration Becomes a Beautiful Memory.',
  contact: {
    phone: '+91 9876543210',
    whatsapp: '+91 9876543210',
    email: 'owner@viratpalace.test',
    visitingHours: 'Daily, 10 AM - 6 PM',
    meetingTimeSlots: ['10:00 AM - 11:00 AM'],
  },
  socialLinks: {
    instagram: '',
    facebook: '',
    youtube: '',
  },
  address: {
    locality: 'Yaduvansh Nagar',
    city: 'Shikohabad',
    state: 'Uttar Pradesh',
    country: 'India',
    streetLandmark: '',
    pinCode: '',
    googleMapsLink: '',
    googleMapsEmbedUrl: '',
  },
  ownerPublicProfile: {},
  venueSpecs: {},
  bookingConfig: {
    minBookingNoticeDays: 10,
    maxBookingAdvanceMonths: 18,
    maxDaysPerBooking: 10,
    bookingHoldMinutes: 15,
    isAdvanceConfigured: false,
  },
  legalPolicies: {},
};

describe('WebsiteSettingsAdminPage validation & persistence', () => {
  beforeEach(() => {
    mockFetchAdminSettings.mockReset();
    mockUpdateAdminSettings.mockReset();
    mockRefreshVenueData.mockReset();
    mockFetchAdminSettings.mockResolvedValue(baseSettings);
    mockRefreshVenueData.mockResolvedValue(undefined);
  });

  it('validates unsafe URL protocols & invalid email, and persists deduplicated meeting slots across tabs', async () => {
    mockUpdateAdminSettings.mockResolvedValue({
      ...baseSettings,
      contact: {
        ...baseSettings.contact,
        meetingTimeSlots: ['10:00 AM - 11:00 AM', '04:00 PM - 05:00 PM'],
      },
      socialLinks: {
        ...baseSettings.socialLinks,
        instagram: 'https://instagram.com/viratpalace',
      },
    });

    render(<WebsiteSettingsAdminPage />);

    const slotsInput = await screen.findByLabelText(
      /Meeting Appointment Time Slots/i
    );
    expect(slotsInput).toHaveValue('10:00 AM - 11:00 AM');

    // Reject javascript: protocol on Instagram URL
    fireEvent.change(screen.getByLabelText(/Instagram URL/i), {
      target: { value: 'javascript:alert(1)' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save All Settings/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      /Instagram URL must be a valid http:\/\/ or https:\/\/ URL/i
    );
    expect(mockUpdateAdminSettings).not.toHaveBeenCalled();

    // Reject unsafe protocol on Google Maps URL on Tab 2
    fireEvent.change(screen.getByLabelText(/Instagram URL/i), {
      target: { value: 'https://instagram.com/viratpalace' },
    });
    fireEvent.click(screen.getByRole('tab', { name: /Address & Map/i }));
    fireEvent.change(
      screen.getByLabelText(/Google Maps Direct Directions Link/i),
      { target: { value: 'data:text/html,<script>1</script>' } }
    );
    fireEvent.click(screen.getByRole('button', { name: /Save All Settings/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      /Google Maps Direct Directions Link must be a valid http:\/\/ or https:\/\/ URL/i
    );
    expect(mockUpdateAdminSettings).not.toHaveBeenCalled();

    // Clear unsafe Maps URL, go back to Contact tab, enter duplicate slots, and save
    fireEvent.change(
      screen.getByLabelText(/Google Maps Direct Directions Link/i),
      { target: { value: '' } }
    );
    fireEvent.click(screen.getByRole('tab', { name: /Business & Contact/i }));
    fireEvent.change(
      screen.getByLabelText(/Meeting Appointment Time Slots/i),
      {
        target: {
          value: '10:00 AM - 11:00 AM\n10:00 AM - 11:00 AM\n04:00 PM - 05:00 PM',
        },
      }
    );

    fireEvent.click(screen.getByRole('button', { name: /Save All Settings/i }));

    await waitFor(() => {
      expect(mockUpdateAdminSettings).toHaveBeenCalledTimes(1);
    });

    const sentPayload = mockUpdateAdminSettings.mock.calls[0][0];
    expect(sentPayload.contact.meetingTimeSlots).toEqual([
      '10:00 AM - 11:00 AM',
      '04:00 PM - 05:00 PM',
    ]);
    expect(sentPayload.socialLinks.instagram).toBe(
      'https://instagram.com/viratpalace'
    );
    expect(sentPayload.address.googleMapsLink).toBeNull();
    expect(sentPayload.bookingConfig.minBookingNoticeDays).toBe(10);
    expect(mockRefreshVenueData).toHaveBeenCalledTimes(1);
    expect(
      await screen.findByText(/Website and venue configuration saved successfully/i)
    ).toBeInTheDocument();
  });
});
