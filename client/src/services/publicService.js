import { apiClient, checkApiHealth, unwrapApiData } from '../config/api';

export { checkApiHealth };

export async function fetchPublicSettings() {
  const res = await apiClient.get('/settings/public');
  return unwrapApiData(res)?.settings ?? null;
}

export async function fetchPublicEvents() {
  const res = await apiClient.get('/events');
  return unwrapApiData(res)?.events ?? [];
}

export async function fetchPublicGallery(params = {}) {
  const res = await apiClient.get('/gallery', { params });
  return {
    items: unwrapApiData(res)?.items ?? [],
    meta: res?.data?.meta ?? null,
  };
}

export async function fetchPublicAmenities(params = {}) {
  const res = await apiClient.get('/amenities', { params });
  return unwrapApiData(res)?.amenities ?? [];
}

export async function fetchMonthlyAvailability(month) {
  const res = await apiClient.get('/availability', {
    params: month ? { month } : {},
  });
  return unwrapApiData(res);
}

export async function checkPublicDateRangeAvailability(startDate, endDate) {
  const res = await apiClient.get('/availability/check', {
    params: { startDate, endDate },
  });
  return unwrapApiData(res);
}

export async function calculatePublicEventPricing(payload) {
  const res = await apiClient.post('/pricing/calculate', payload);
  return unwrapApiData(res)?.breakdown ?? null;
}

export async function createPublicBookingHold(payload) {
  const res = await apiClient.post('/bookings/hold', payload);
  return unwrapApiData(res)?.booking ?? null;
}

export async function fetchPublicBookingStatus(bookingCode) {
  const cleanCode = encodeURIComponent(String(bookingCode || '').trim());
  const res = await apiClient.get(`/bookings/status/${cleanCode}`);
  return unwrapApiData(res)?.booking ?? null;
}

export async function fetchAvailableMeetingSlots(date) {
  const res = await apiClient.get('/meetings/available-slots', {
    params: { date },
  });
  return unwrapApiData(res);
}

export async function createPublicMeetingRequest(payload) {
  const res = await apiClient.post('/meetings', payload);
  return unwrapApiData(res)?.meeting ?? null;
}
