import { it, expect, afterAll } from 'vitest'
import { agent } from './helper.js'
import { close } from '../src/repositories/sql.js'
import { day } from '../src/services/core.js'
afterAll(close)
it('assignments, shift, simulated report and Excel', async () => {
  const a = await agent('admin'),
    s = await agent('desk')
  const path = '/admin/staff-room-assignments',
    ids = []
  try {
    for (const staff_id of [1, 2, 3]) {
      const res = await a
        .post(path, { staff_id, room_id: 1, start_date: day(6), end_date: day(8) })
        .expect(staff_id === 3 ? 409 : 200)
      if (res.body.id) ids.push(res.body.id)
    }
  } finally {
    for (const k of ids) await a.patch(path + '/' + k, {}).expect(200)
  }
  await s.post('/shifts/open', { amount: 100, note: 'Ca mới' }).expect(200)
  await s.post('/shifts/movement', { amount: -40, note: 'Chi thử' }).expect(200)
  await s.post('/shifts/close', { amount: 55, note: 'Bàn giao' }).expect(200)
  expect(Number((await s.get('/me/shifts')).body.items[0].variance)).toBe(-5)
  const range = '?from=' + day() + '&to=' + day()
  const report = (await a.get('/admin/reports' + range).expect(200)).body
  expect(report.available).toBe(380)
  expect(report.net).toBe(report.gross - report.refunded)
  await a
    .get('/admin/reports/export' + range)
    .expect(200)
    .expect('Content-Type', /spreadsheet/)
})
it('voucher, rollback and reschedule', async () => {
  const a = await agent('guest2')
  const d = { roomTypeId: 4, checkIn: day(65), checkOut: day(66), guests: 2, voucherCode: 'WELCOME10' }
  const v = (await a.post('/quotes', d).expect(200)).body
  expect(v.discount).toBeGreaterThan(0)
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
  const u = '/bookings/' + b.id
  const p = (await a.post(u + '/payments', { method: 'MOMO', provider: 'mock' }).expect(201)).body
  await a.post('/demo/payments/' + p.id + '/action', { scenario: 'SUCCESS' }).expect(200)
  const dates = { checkIn: d.checkIn, checkOut: day(68) }
  const preview = (await a.post(u + '/change-preview', dates).expect(200)).body
  await a.post(u + '/change', { ...dates, reason: 'Thêm ngày', expectedTotal: 1 }).expect(409)
  expect((await a.get(u)).body.checkOut).toBe(d.checkOut)
  await a
    .post(u + '/change', { ...dates, reason: 'Thêm ngày', expectedTotal: preview.total, method: 'MOMO' })
    .expect(200)
  await a.post(u + '/reviews', { rating: 5, comment: 'Sớm' }).expect(409)
  await a.post(u + '/cancel', { reason: 'Thử nghiệm' }).expect(200)
})
