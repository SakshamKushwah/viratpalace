import axios from 'axios';

export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api/v1';

export class ApiClientError extends Error {
  constructor(message, { status = 0, code = 'NETWORK_ERROR', details = [] } = {}) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  timeout: 45000,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
});

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status || 0;
    const payload = error.response?.data;
    const message =
      payload?.message ||
      error.message ||
      'Unable to reach Virat Palace server.';
    const code = payload?.error?.code || (status ? 'HTTP_ERROR' : 'NETWORK_ERROR');
    const details = payload?.error?.details || [];

    return Promise.reject(
      new ApiClientError(message, { status, code, details })
    );
  }
);

export function unwrapApiData(response) {
  return response?.data?.data ?? null;
}

export async function checkApiHealth() {
  const response = await apiClient.get('/health');
  return unwrapApiData(response);
}
