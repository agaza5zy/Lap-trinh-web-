import { it, expect, afterAll } from 'vitest'
import { agent } from './helper.js'
import { q, close } from '../src/repositories/sql.js'
import { day } from '../src/services/core.js'
import { cancelPrice } from '../src/services/finance.js'
afterAll(close)
it('policy boundaries', () => {
  const b = { checkIn: '2027-01-01', paid: 101, policy_snapshot: '{"checkIn":14,"half":24,"full":72}' }
  expect(
    [72, 24, 23].map(
      (n) => cancelPrice(b, false, Date.parse(b.checkIn) + (7 - n) * 3600000).refundAmount,
    ),
  ).toEqual([101, 50, 0])
})
it('new bookings refuse simulated payments and cancel without simulated refund', async () => {
  const a = await agent('guest1'),
    admin = await agent('admin')
  const d = { checkIn: day(20), checkOut: day(21), guests: 1, roomTypeId: 2 }
  const v = (await a.post('/quotes', d).expect(200)).body
  const b = (
    await a
      .post('/bookings', {
        ...d,
        expectedTotal: v.total,
        policyVersion: v.policyVersion,
        guestName: 'An An',
        guestEmail: 'a@example.test',
        guestPhone: '0900000000',
      })
      .expect(201)
  ).body
  const url = '/bookings/' + b.id
  expect(b.qr_checkout).toBeTruthy()
  for (const u of [a, admin]) {
    await u.post(url + '/payments', { method: 'MOMO', provider: 'mock' }).expect(410)
    await u.post('/demo/payments/1/action', { scenario: 'SUCCESS' }).expect(410)
  }
  const result = (await a.post(url + '/cancel', { reason: 'Đổi kế hoạch' }).expect(200)).body
  expect(result.manualQR).toBe(true)
  expect(await q('select id from payments where booking_id=@id', { id: b.id })).toHaveLength(0)
})
