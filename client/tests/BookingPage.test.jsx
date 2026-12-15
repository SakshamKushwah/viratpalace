import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import BookingPage from '../src/pages/public/BookingPage';
import {
  addDaysToIsoDate,
  formatDisplayDate,
  getMaxAdvanceIsoDate,
  getTodayIsoLocal,
} from '../src/utils/formatDate';

const mockFetchMonthlyAvailability = vi.fn();
const mockCheckPublicDateRangeAvailability = vi.fn();
const mockCalculatePublicEventPricing = vi.fn();
const mockCreatePublicBookingHold = vi.fn();
const mockFetchPublicBookingStatus = vi.fn();
const mockCreateAdvancePaymentOrder = vi.fn();

const todayIso = getTodayIsoLocal();
const minDateIso = addDaysToIsoDate(todayIso, 10);
const maxDateIso = getMaxAdvanceIsoDate(18);
const validBookingDate = addDaysToIsoDate(todayIso, 14);
const tooSoonDate = addDaysToIsoDate(todayIso, 3);

vi.mock('../src/context/VenueDataContext', () => ({
  useVenueData: () => ({
    dbConnected: true,
    venue: {
      name: 'Virat Palace',
      location: {
        locality: 'Yaduvansh Nagar',
        city: 'Shikohabad',
        state: 'Uttar Pradesh',
        country: 'India',
        fullAddress: 'Yaduvansh Nagar, Shikohabad, Uttar Pradesh, India',
      },
      contact: { phone: '+91 9876543210', email: 'owner@viratpalace.test' },
      bookingConfig: {
        minBookingNoticeDays: 10,
        maxBookingAdvanceMonths: 18,
        maxDaysPerBooking: 7,
        bookingHoldMinutes: 15,
        minOnlineBookingDate: minDateIso,
        maxOnlineBookingDate: maxDateIso,
        isAdvanceConfigured: true,
        isOnlinePaymentEnabled: true,
      },
    },
    events: [
      {
        id: 'evt-marriage',
        dbId: 'evt-marriage',
        slug: 'marriage',
        name: 'Marriage',
        basePrice: '₹1,20,000',
        basePricePaise: 12000000,
        isPriceConfigured: true,
        defaultCapacity: 500,
      },
      {
        id: 'evt-corporate',
        dbId: 'evt-corporate',
        slug: 'corporate',
        name: 'Corporate Events',
        basePrice: null,
        basePricePaise: null,
        isPriceConfigured: false,
        defaultCapacity: 300,
      },
    ],
    facilities: [],
  }),
}));

vi.mock('../src/services/publicService', () => ({
  fetchMonthlyAvailability: (...args) => mockFetchMonthlyAvailability(...args),
  checkPublicDateRangeAvailability: (...args) =>
    mockCheckPublicDateRangeAvailability(...args),
  calculatePublicEventPricing: (...args) =>
    mockCalculatePublicEventPricing(...args),
  createPublicBookingHold: (...args) => mockCreatePublicBookingHold(...args),
  fetchPublicBookingStatus: (...args) => mockFetchPublicBookingStatus(...args),
}));

vi.mock('../src/services/paymentService', () => ({
  createAdvancePaymentOrder: (...args) => mockCreateAdvancePaymentOrder(...args),
  verifyAdvancePayment: vi.fn(),
  reportAdvancePaymentFailure: vi.fn(),
}));

const sampleHold = {
  _id: 'booking-db-1',
  bookingCode: 'VP-2026-ABCD12',
  eventNameSnapshot: 'Marriage',
  startDate: validBookingDate,
  endDate: validBookingDate,
  totalDays: 1,
  expectedGuests: 350,
  status: 'pending_hold',
  paymentStatus: 'unpaid',
  createdAtIst: '15 Dec 2026, 06:30:00 pm IST',
  holdExpiresAt: new Date(Date.now() + 14 * 60 * 1000).toISOString(),
  holdExpiresAtIst: '15 Dec 2026, 06:45:00 pm IST',
  isAdvanceConfigured: true,
  isOnlinePaymentEnabled: true,
  customer: {
    fullName: 'Vikram Singhania',
    mobile: '9876543210',
    email: 'vikram@example.com',
  },
  pricing: {
    baseSubtotalPaise: 12000000,
    amenitiesTotalPaise: 0,
    discountAmountPaise: 0,
    taxAmountPaise: 0,
    totalAmountPaise: 12000000,
    advanceAmountPaise: 3000000,
    amountPaidPaise: 0,
    remainingBalancePaise: 9000000,
  },
};

describe('BookingPage production readiness workflow', () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    mockFetchMonthlyAvailability.mockResolvedValue({ statusMap: {} });
    mockCheckPublicDateRangeAvailability.mockResolvedValue({
      available: true,
      unavailableDates: [],
    });
    mockCalculatePublicEventPricing.mockResolvedValue({
      totalDays: 1,
      baseSubtotalPaise: 12000000,
      amenitiesTotalPaise: 0,
      discountAmountPaise: 0,
      taxAmountPaise: 0,
      totalAmountPaise: 12000000,
      isAdvanceConfigured: true,
      advanceAmountPaise: 3000000,
      remainingBalancePaise: 9000000,
      dailyBreakdown: [],
      selectedAmenities: [],
    });
    mockCreatePublicBookingHold.mockReset();
    mockFetchPublicBookingStatus.mockReset();
    mockCreateAdvancePaymentOrder.mockReset();
  });

  afterEach(() => {
    window.sessionStorage.clear();
    vi.useRealTimers();
  });

  it('displays online booking window restrictions, flags out-of-window dates, shows only one conflict alert on range span, and dismisses cleanly', async () => {
    const target = new Date();
    const mTarget = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 2, 1));
    const prefix = `${mTarget.getUTCFullYear()}-${String(mTarget.getUTCMonth() + 1).padStart(2, '0')}`;

    mockFetchMonthlyAvailability.mockImplementation(async (m) =>
      m === prefix ? { statusMap: { [`${prefix}-12`]: 'blocked' } } : { statusMap: {} }
    );

    render(
      <MemoryRouter>
        <BookingPage />
      </MemoryRouter>
    );

    const notice = screen.getByTestId('booking-window-notice');
    expect(notice).toHaveTextContent(/10-Day Advance Notice/i);
    expect(notice).toHaveTextContent(formatDisplayDate(minDateIso));
    expect(notice).toHaveTextContent(formatDisplayDate(maxDateIso));

    // Span conflict in calendar produces ONLY 1 role="alert" (no duplicate alert) and Dismiss clears it cleanly
    const nextBtn = screen.getByRole('button', { name: 'Next month' });
    fireEvent.click(nextBtn);
    fireEvent.click(nextBtn);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /\(blocked\)/i })).toBeDisabled();
    });

    fireEvent.click(screen.getByRole('button', { name: /10 .* \(Selectable\)/i }));
    fireEvent.click(screen.getByRole('button', { name: /15 .* \(Selectable\)/i }));

    const alerts = screen.getAllByRole('alert');
    expect(alerts.length).toBe(1);
    expect(alerts[0]).toHaveTextContent(/unavailable dates/i);

    fireEvent.click(screen.getByRole('button', { name: /Dismiss/i }));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();

    // Selecting date < 10 days displays window restriction alert
    fireEvent.change(screen.getByLabelText(/Event Start Date \*/i), {
      target: { value: tooSoonDate },
    });
    expect(screen.getByTestId('booking-window-error')).toHaveTextContent(
      /10 days advance notice/i
    );

    // Unpriced event displays configuration-required message
    fireEvent.click(screen.getByRole('radio', { name: /Corporate Events/i }));
    expect(
      screen.getByText(/Pricing To Be Configured By Owner/i)
    ).toBeInTheDocument();
  });

  it('recovers active hold after reload, invokes Razorpay order creation on Pay Advance click, and handles countdown expiry', async () => {
    const activeHold = {
      ...sampleHold,
      holdExpiresAt: new Date(Date.now() + 4000).toISOString(),
    };
    window.sessionStorage.setItem(
      'vp_active_booking_hold',
      JSON.stringify(activeHold)
    );
    mockFetchPublicBookingStatus.mockResolvedValue({
      ...activeHold,
      status: 'pending_hold',
    });
    mockCreateAdvancePaymentOrder.mockResolvedValue({
      razorpayKeyId: 'rzp_test_Key01',
      orderId: 'order_123',
      amountPaise: 3000000,
      currency: 'INR',
      venueName: 'Virat Palace',
      description: 'Advance Deposit',
      prefill: { name: 'Vikram Singhania' },
    });

    render(
      <MemoryRouter>
        <BookingPage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(mockFetchPublicBookingStatus).toHaveBeenCalledTimes(1);
    });

    const payBtn = await screen.findByRole('button', {
      name: /Pay Advance Now/i,
    });
    expect(payBtn).toBeEnabled();
    expect(payBtn).toHaveTextContent('30,000');

    // Click Pay Advance Now -> calls createAdvancePaymentOrder
    fireEvent.click(payBtn);
    await waitFor(() => {
      expect(mockCreateAdvancePaymentOrder).toHaveBeenCalledWith({
        bookingId: 'booking-db-1',
        bookingCode: 'VP-2026-ABCD12',
      });
    });

    // Advance Date clock past expiry to test timer transition
    vi.useFakeTimers({
      now: new Date(Date.now() + 10_000),
      toFake: ['Date'],
    });

    await act(async () => {
      await new Promise((r) => setTimeout(r, 1100));
    });

    expect(
      await screen.findByText(/Temporary Hold Window Elapsed/i)
    ).toBeInTheDocument();
    expect(window.sessionStorage.getItem('vp_active_booking_hold')).toBeNull();
  });

  it('displays confirmedAtIst & purges PII from sessionStorage on confirmed reload, avoids duplicate fetch on expired reload, and clears stale receipt on 404', async () => {
    // 1. Confirmed reload -> removes PII from sessionStorage & displays confirmedAtIst
    window.sessionStorage.setItem(
      'vp_active_booking_hold',
      JSON.stringify(sampleHold)
    );
    mockFetchPublicBookingStatus.mockResolvedValue({
      ...sampleHold,
      status: 'confirmed',
      paymentStatus: 'advance_paid',
      confirmedAtIst: '15 Dec 2026, 06:35:00 pm IST',
      pricing: {
        ...sampleHold.pricing,
        amountPaidPaise: 3000000,
        remainingBalancePaise: 9000000,
      },
    });

    const { unmount } = render(
      <MemoryRouter>
        <BookingPage />
      </MemoryRouter>
    );

    expect(
      await screen.findByText(/Confirmed at 15 Dec 2026, 06:35:00 pm IST/i)
    ).toBeInTheDocument();
    expect(window.sessionStorage.getItem('vp_active_booking_hold')).toBeNull();
    unmount();

    // 2. Expired reload -> calls fetchPublicBookingStatus only ONCE and purges sessionStorage
    mockFetchPublicBookingStatus.mockReset();
    window.sessionStorage.setItem(
      'vp_active_booking_hold',
      JSON.stringify({
        ...sampleHold,
        holdExpiresAt: new Date(Date.now() - 5000).toISOString(),
      })
    );
    mockFetchPublicBookingStatus.mockResolvedValue({
      ...sampleHold,
      status: 'expired',
    });

    const res2 = render(
      <MemoryRouter>
        <BookingPage />
      </MemoryRouter>
    );
    expect(
      await screen.findByText(/Temporary Hold Window Elapsed/i)
    ).toBeInTheDocument();
    expect(mockFetchPublicBookingStatus).toHaveBeenCalledTimes(1);
    expect(window.sessionStorage.getItem('vp_active_booking_hold')).toBeNull();
    res2.unmount();

    // 3. Stale 404 BOOKING_NOT_FOUND -> removes receipt from UI and clears sessionStorage
    mockFetchPublicBookingStatus.mockReset();
    window.sessionStorage.setItem(
      'vp_active_booking_hold',
      JSON.stringify(sampleHold)
    );
    mockFetchPublicBookingStatus.mockRejectedValue({
      status: 404,
      code: 'BOOKING_NOT_FOUND',
      message: 'Booking reference not found.',
    });

    render(
      <MemoryRouter>
        <BookingPage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(
        screen.queryByRole('region', {
          name: /Booking hold confirmation receipt/i,
        })
      ).not.toBeInTheDocument();
      expect(window.sessionStorage.getItem('vp_active_booking_hold')).toBeNull();
    });
  });
});
