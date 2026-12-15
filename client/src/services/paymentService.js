import { apiClient, unwrapApiData } from '../config/api';

export async function createAdvancePaymentOrder(payload) {
  const res = await apiClient.post('/payments/create-order', payload);
  return unwrapApiData(res)?.order ?? null;
}

export async function verifyAdvancePayment(payload) {
  const res = await apiClient.post('/payments/verify', payload);
  return unwrapApiData(res);
}

export async function reportAdvancePaymentFailure(payload) {
  const res = await apiClient.post('/payments/failure', payload);
  return unwrapApiData(res);
}
