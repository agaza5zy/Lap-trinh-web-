import test from 'node:test';
import assert from 'node:assert/strict';
import { serializeVnpay, signVnpay, verifyVnpay, sortedVnpayParams } from '../src/utils/vnpay.js';

const secret = 'sandbox-only-test-secret-not-for-production';
const params = {
  vnp_TmnCode: 'DEMO1234', vnp_TxnRef: 'VNH101', vnp_Amount: '150000000',
  vnp_OrderInfo: 'Thanh toan VNHotel VH123', vnp_CreateDate: '20261129120000',
};

test('signing is independent of input key order', () => {
  const signature = signVnpay(params, secret);
  assert.equal(signature.length, 128);
  assert.equal(signature, signVnpay(Object.fromEntries(Object.entries(params).reverse()), secret));
});
test('verifies original hash and rejects tampered amount', () => {
  const request = { ...params, vnp_SecureHash: signVnpay(params, secret) };
  assert.equal(verifyVnpay(request, secret), true);
  assert.equal(verifyVnpay({ ...request, vnp_Amount: '1' }, secret), false);
  assert.equal(verifyVnpay({ ...request, vnp_SecureHash: '0'.repeat(128) }, secret), false);
});
test('does not sign vnp_SecureHash and rejects extraneous keys', () => {
  assert.deepEqual(Object.keys(sortedVnpayParams({ ...params, ignored: 'X', vnp_SecureHash: 'ABC' })).sort(), Object.keys(params).sort());
  assert.ok(serializeVnpay(params).includes('vnp_OrderInfo=Thanh+toan+VNHotel+VH123'));
});
