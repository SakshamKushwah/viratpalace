import { apiClient, unwrapApiData } from '../config/api';

// Auth (HTTP-only cookie session — no localStorage/sessionStorage tokens)
export async function loginOwnerRequest(credentials) {
  const res = await apiClient.post('/auth/login', credentials);
  return unwrapApiData(res)?.user ?? null;
}

export async function logoutOwnerRequest() {
  await apiClient.post('/auth/logout');
}

export async function fetchCurrentOwnerRequest() {
  const res = await apiClient.get('/auth/me');
  return unwrapApiData(res)?.user ?? null;
}

// Overview & Customer Directory
export async function fetchAdminOverview() {
  const res = await apiClient.get('/admin/overview');
  return unwrapApiData(res);
}

export async function fetchAdminCustomers(params = {}) {
  const res = await apiClient.get('/admin/customers', { params });
  return {
    customers: unwrapApiData(res)?.customers ?? [],
    meta: res?.data?.meta ?? null,
  };
}

// Bookings
export async function fetchAdminBookings(params = {}) {
  const res = await apiClient.get('/bookings', { params });
  return {
    bookings: unwrapApiData(res)?.bookings ?? [],
    meta: res?.data?.meta ?? null,
  };
}

export async function fetchAdminBookingById(id) {
  const res = await apiClient.get(`/bookings/${id}`);
  return unwrapApiData(res)?.booking ?? null;
}

export async function createAdminManualBooking(payload) {
  const res = await apiClient.post('/bookings/manual', payload);
  return unwrapApiData(res)?.booking ?? null;
}

export async function updateAdminBookingStatus(id, payload) {
  const res = await apiClient.patch(`/bookings/${id}/status`, payload);
  return unwrapApiData(res)?.booking ?? null;
}

// Calendar & Availability
export async function fetchAdminAvailability(params = {}) {
  const res = await apiClient.get('/availability/admin', { params });
  return unwrapApiData(res);
}

export async function blockAdminDates(payload) {
  const res = await apiClient.post('/availability/block', payload);
  return unwrapApiData(res);
}

export async function unblockAdminDates(payload) {
  const res = await apiClient.post('/availability/unblock', payload);
  return unwrapApiData(res);
}

// Gallery
export async function fetchAdminGallery() {
  const res = await apiClient.get('/gallery/admin');
  return unwrapApiData(res)?.items ?? [];
}

export async function createAdminGalleryItem(payload) {
  const res = await apiClient.post('/gallery', payload);
  return unwrapApiData(res)?.item ?? null;
}

export async function updateAdminGalleryItem(id, payload) {
  const res = await apiClient.patch(`/gallery/${id}`, payload);
  return unwrapApiData(res)?.item ?? null;
}

export async function deleteAdminGalleryItem(id) {
  await apiClient.delete(`/gallery/${id}`);
}

// Facilities & Amenities
export async function fetchAdminAmenities() {
  const res = await apiClient.get('/amenities/admin');
  return unwrapApiData(res)?.amenities ?? [];
}

export async function createAdminAmenity(payload) {
  const res = await apiClient.post('/amenities', payload);
  return unwrapApiData(res)?.amenity ?? null;
}

export async function updateAdminAmenity(id, payload) {
  const res = await apiClient.patch(`/amenities/${id}`, payload);
  return unwrapApiData(res)?.amenity ?? null;
}

export async function deleteAdminAmenity(id) {
  await apiClient.delete(`/amenities/${id}`);
}

// Events & Pricing
export async function fetchAdminEvents() {
  const res = await apiClient.get('/events/admin');
  return unwrapApiData(res)?.events ?? [];
}

export async function createAdminEvent(payload) {
  const res = await apiClient.post('/events', payload);
  return unwrapApiData(res)?.event ?? null;
}

export async function updateAdminEvent(id, payload) {
  const res = await apiClient.patch(`/events/${id}`, payload);
  return unwrapApiData(res)?.event ?? null;
}

export async function deleteAdminEvent(id) {
  await apiClient.delete(`/events/${id}`);
}

export async function fetchAdminPricingRules() {
  const res = await apiClient.get('/pricing/rules');
  return unwrapApiData(res)?.rules ?? [];
}

export async function createAdminPricingRule(payload) {
  const res = await apiClient.post('/pricing/rules', payload);
  return unwrapApiData(res)?.rule ?? null;
}

export async function updateAdminPricingRule(id, payload) {
  const res = await apiClient.patch(`/pricing/rules/${id}`, payload);
  return unwrapApiData(res)?.rule ?? null;
}

export async function deleteAdminPricingRule(id) {
  await apiClient.delete(`/pricing/rules/${id}`);
}

// Meetings
export async function fetchAdminMeetings(params = {}) {
  const res = await apiClient.get('/meetings', { params });
  return {
    meetings: unwrapApiData(res)?.meetings ?? [],
    meta: res?.data?.meta ?? null,
  };
}

export async function updateAdminMeetingStatus(id, payload) {
  const res = await apiClient.patch(`/meetings/${id}/status`, payload);
  return unwrapApiData(res)?.meeting ?? null;
}

// Website Settings
export async function fetchAdminSettings() {
  const res = await apiClient.get('/settings');
  return unwrapApiData(res)?.settings ?? null;
}

export async function updateAdminSettings(payload) {
  const res = await apiClient.patch('/settings', payload);
  return unwrapApiData(res)?.settings ?? null;
}

// Cloudinary Media Uploads
export async function fetchAdminUploadStatus() {
  const res = await apiClient.get('/uploads/status');
  return unwrapApiData(res);
}

export async function uploadAdminImageFile(file, target = 'gallery', onProgress) {
  const formData = new FormData();
  formData.append('image', file);
  formData.append('target', target);

  const res = await apiClient.post('/uploads/image', formData, {
    timeout: 60000,
    headers: {
      'Content-Type': 'multipart/form-data',
    },
    onUploadProgress: (progressEvent) => {
      if (typeof onProgress === 'function' && progressEvent.total) {
        const percent = Math.min(
          100,
          Math.round((progressEvent.loaded * 100) / progressEvent.total)
        );
        onProgress(percent);
      }
    },
  });

  return unwrapApiData(res)?.asset ?? null;
}

export async function deleteAdminUploadedImage(publicId) {
  const res = await apiClient.delete('/uploads/image', {
    data: { publicId },
  });
  return unwrapApiData(res);
}
