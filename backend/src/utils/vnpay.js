import crypto from 'node:crypto';
function safeEqual(a, b) {
  const left = Buffer.from(String(a || ''), 'utf8');
  const right = Buffer.from(String(b || ''), 'utf8');
  return left.length === right.length && crypto.timingSafeEqual(left, right);
}

// VNPAY 2.1.0: sort keys and URL-encode values before signing HMAC-SHA512.
export function sortedVnpayParams(input) {
  const sorted = {};
  for (const key of Object.keys(input).filter((name) => /^vnp_[A-Za-z0-9]+$/.test(name) && !['vnp_SecureHash', 'vnp_SecureHashType'].includes(name)).sort()) {
    if (typeof input[key] !== 'string' && typeof input[key] !== 'number') continue;
    if (String(input[key]) === '') continue;
    sorted[key] = String(input[key]);
  }
  return sorted;
}
export function serializeVnpay(input) {
  const sorted = sortedVnpayParams(input);
  return Object.keys(sorted).map((k) => `${encodeURIComponent(k)}=${encodeURIComponent(sorted[k]).replace(/%20/g, '+')}`).join('&');
}
export function signVnpay(input, secret) {
  if (!secret) throw new Error('VNPAY_HASH_SECRET is required');
  return crypto.createHmac('sha512', secret).update(serializeVnpay(input), 'utf8').digest('hex');
}
export function verifyVnpay(input, secret) {
  const received = input?.vnp_SecureHash;
  if (!secret || typeof received !== 'string' || !/^[a-f0-9]{128}$/i.test(received)) return false;
  return safeEqual(signVnpay(input, secret).toLowerCase(), received.toLowerCase());
}
