import crypto from 'node:crypto';

function safeHexTimingEqual(expectedHex, candidateHex) {
  if (
    typeof expectedHex !== 'string' ||
    typeof candidateHex !== 'string' ||
    expectedHex.length === 0 ||
    expectedHex.length !== candidateHex.length
  ) {
    return false;
  }

  const expectedBuf = Buffer.from(expectedHex, 'utf8');
  const candidateBuf = Buffer.from(candidateHex, 'utf8');
  if (expectedBuf.length !== candidateBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(expectedBuf, candidateBuf);
}

export function computeRazorpayOrderPaymentHmac({
  orderId,
  paymentId,
  keySecret,
}) {
  return crypto
    .createHmac('sha256', keySecret)
    .update(`${orderId}|${paymentId}`)
    .digest('hex');
}

export function verifyRazorpayPaymentSignature({
  orderId,
  paymentId,
  signature,
  keySecret,
}) {
  if (!orderId || !paymentId || !signature || !keySecret) {
    return false;
  }
  const expected = computeRazorpayOrderPaymentHmac({
    orderId,
    paymentId,
    keySecret,
  });
  return safeHexTimingEqual(expected, String(signature).trim());
}

export function computeRazorpayWebhookHmac({ rawBodyBuffer, webhookSecret }) {
  return crypto
    .createHmac('sha256', webhookSecret)
    .update(rawBodyBuffer)
    .digest('hex');
}

export function verifyRazorpayWebhookSignature({
  rawBodyBuffer,
  signatureHeader,
  webhookSecret,
}) {
  if (
    !Buffer.isBuffer(rawBodyBuffer) ||
    rawBodyBuffer.length === 0 ||
    !signatureHeader ||
    !webhookSecret
  ) {
    return false;
  }
  const expected = computeRazorpayWebhookHmac({
    rawBodyBuffer,
    webhookSecret,
  });
  return safeHexTimingEqual(expected, String(signatureHeader).trim());
}
