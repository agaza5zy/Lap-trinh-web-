import { it, expect, afterAll } from 'vitest'
import { agent } from './helper.js'
import { close } from '../src/repositories/sql.js'
import { day } from '../src/services/core.js'
afterAll(close)
it('desk stay cash and housekeeping', async () => {
  const a = await agent('desk'),
    h = await agent('clean')
  await h.get('/bookings').expect(403)

  const d = { roomTypeId: 3, checkIn: day(), checkOut: day(1), guests: 1 }
  const v = (await a.post('/quotes', d).expect(200)).body
  const book = async () =>
    (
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
  const b = await book(),
    url = '/bookings/' + b.id
  const payload = { guests: [{ name: 'An An', verified: true }], reason: 'Đã kiểm tra' }
  await a.post(url + '/checkin', payload).expect(200)
  const key = crypto.randomUUID()
  await a.post(url + '/services', { serviceId: 1, quantity: 1 }, key).expect(200)
  await a.post(url + '/services', { serviceId: 1, quantity: 1 }, key).expect(200)
  await a.post(url + '/services', { serviceId: 1, quantity: 2 }, key).expect(409)
  expect((await a.get(url)).body.services).toHaveLength(1)
  await a.post(url + '/checkout').expect(422)
  const amount = v.total + 100000
  await a.post(url + '/cash-payments', { method: 'CASH', amount }).expect(422)
  await a.post('/shifts/open', { amount: 0, note: 'Mở ca kiểm thử' }).expect(200)
  await a.post(url + '/cash-payments', { method: 'CASH', amount: amount + 1 }).expect(422)
  await a.post(url + '/cash-payments', { method: 'CASH', amount }).expect(200)
  await a.post(url + '/checkout').expect(200)
  const shift = (await a.get('/me/shifts')).body.items[0].id
  const ledger = (await a.get('/me/shifts/' + shift + '/movements').expect(200)).body
  expect(Number(ledger.items[0].amount)).toBe(amount)
  expect(
    (await a.get('/staff/dashboard?shift=' + shift).expect(200)).body.bookings.some(
      (x) => x.id === b.id,
    ),
  ).toBe(true)
  await a.post('/shifts/close', { amount, note: 'Bàn giao' }).expect(200)
  const next = await book()
  expect(next.roomId).toBe(b.roomId)
  await a.post('/bookings/' + next.id + '/checkin', payload).expect(422)
  for (const status of ['CLEANING', 'CLEAN', 'INSPECTED'])
    await h.patch('/housekeeping/tasks/' + b.roomId, { status }).expect(200)
  await a.post('/bookings/' + next.id + '/cancel', { reason: 'Thử nghiệm' }).expect(200)
  const rooms = (await h.get('/housekeeping/tasks')).body.items
  expect(rooms.length).toBeGreaterThan(0)
  expect(JSON.stringify(rooms)).not.toMatch(/guest_phone|paid|total/)
})
it('customer completes stay and reviews once', async () => {
  const a = await agent('guest1'),
    desk = await agent('desk'),
    hk = await agent('clean')
  const d = { roomTypeId: 5, checkIn: day(), checkOut: day(1), guests: 1 }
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
  const p = (await a.post(url + '/payments', { provider: 'mock', method: 'VNPAY' }).expect(201)).body
  await a.post('/demo/payments/' + p.id + '/action', { scenario: 'SUCCESS' }).expect(200)
  await desk
    .post(url + '/checkin', { guests: [{ name: 'An An', verified: true }], reason: 'Khách đến sớm' })
    .expect(200)
  await desk.post(url + '/checkout').expect(200)
  for (const status of ['CLEANING', 'CLEAN'])
    await hk.patch('/housekeeping/tasks/' + b.roomId, { status }).expect(200)
  await a.post(url + '/reviews', { rating: 5, comment: 'Tốt' }).expect(200)
  await a.post(url + '/reviews', { rating: 4, comment: 'Thử lại' }).expect(409)
  expect((await a.get('/rooms/5/reviews')).body.items[0].rating).toBe(5)
})
