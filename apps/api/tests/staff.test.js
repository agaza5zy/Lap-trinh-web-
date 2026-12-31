import { it, expect, afterAll } from 'vitest'
import { agent } from './helper.js'
import { close } from '../src/repositories/sql.js'
import { day } from '../src/services/core.js'
afterAll(close)
it('new orders require customer and do not permit desk payment, check-in before confirmation or real lodging', async () => {
  const desk = await agent('desk'),
    h = await agent('clean'),
    a = await agent('guest1')
  await h.get('/bookings').expect(403)
  const d = { roomTypeId: 3, checkIn: day(), checkOut: day(1), guests: 1 }
  const v = (await a.post('/quotes', d).expect(200)).body
  const data = {
    ...d,
    expectedTotal: v.total,
    policyVersion: v.policyVersion,
    guestName: 'An An',
    guestEmail: 'a@example.test',
    guestPhone: '0900000000',
  }
  await desk.post('/bookings', data).expect(403)
  const b = (await a.post('/bookings', data).expect(201)).body
  const url = '/bookings/' + b.id
  expect(b.qr_checkout).toBeTruthy()
  await desk
    .post(url + '/checkin', {
      bookingCode: b.code,
      roomId: 1,
      otp: '123456',
      guests: [{ name: 'An An', verified: true }],
    })
    .expect(409)
  await desk.post(url + '/cash-payments', { method: 'CASH', amount: 5000 }).expect(409)
  await a.post(url + '/cancel', { reason: 'Kiểm thử' }).expect(200)
  const rooms = (await h.get('/housekeeping/tasks').expect(200)).body.items
  expect(rooms.length).toBeGreaterThan(0)
  expect(JSON.stringify(rooms)).not.toMatch(/guest_phone|paid|total/)
})
