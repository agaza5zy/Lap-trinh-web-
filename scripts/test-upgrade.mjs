import { test } from 'node:test'
import assert from 'node:assert/strict'
import { notificationMessage } from '../apps/api/src/providers/notification.js'
test('booking confirmation email clearly identifies demo and server amount', () => {
  const message = notificationMessage('CONFIRMED', {
    code: 'VN-DEMO',
    total: 400000,
    checkIn: '2027-01-01',
    checkOut: '2027-01-02',
  })
  assert.match(message.subject, /Đã xác nhận đặt phòng/)
  assert.match(message.text, /01\/01\/2027/)
  assert.match(message.text, /400\.000 VNĐ/)
  assert.match(message.text, /không thu tiền thật/)
})
test('legacy outbox payload works and missing dates omitted', () => {
  const message = notificationMessage('CANCELLED', { code: 'VN-OLD', total: 800000 })
  assert.match(message.subject, /Đơn đã hủy/)
  assert.doesNotMatch(message.text, /undefined|Invalid Date|Nhận phòng:/)
})
