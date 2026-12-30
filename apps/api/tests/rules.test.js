import { it, expect, afterAll } from 'vitest'
import { agent } from './helper.js'
import { q, transaction, close } from '../src/repositories/sql.js'
import { day, random } from '../src/services/core.js'
import { reminders } from '../src/jobs/worker.js'
import { expire } from '../src/services/inventory.js'
afterAll(close)
const contact = { guestName: 'An An', guestEmail: 'an@example.test', guestPhone: '0900000000' }
it('voucher final use, expiry and adjacent night', async () => {
  const a = await agent('guest1'),
    b = await agent('guest2'),
    admin = await agent('admin')
  const code = 'VC' + random().slice(0, 12).toUpperCase()
  await admin
    .post('/admin/vouchers', {
      code,
      percent_off: 10,
      max_discount: 250000,
      min_total: 0,
      usage_limit: 1,
      starts: day(),
      ends: day(50),
      type_id: 2,
      active: true,
    })
    .expect(200)
  const d = { roomTypeId: 2, guests: 1, checkIn: day(46), checkOut: day(47), voucherCode: code }
  const { body: v } = await a.post('/quotes', d).expect(200)
  const orders = await Promise.all(
    [a, b].map((c) =>
      c.post('/bookings', { ...d, ...contact, expectedTotal: v.total, policyVersion: v.policyVersion }),
    ),
  )
  expect(orders.map((x) => x.status).sort()).toEqual([201, 409])
  const order = orders.find((x) => x.status === 201).body
  const after = (
    await a
      .post('/quotes', { roomTypeId: 2, guests: 1, checkIn: day(47), checkOut: day(48) })
      .expect(200)
  ).body
  expect(after.availableCount).toBe(110)
  await q('update bookings set expires_at=sysutcdatetime() where id=@id', { id: order.id })
  await a.post('/quotes', d).expect(200)
  await transaction(expire)
  expect((await q('select status from bookings where id=@id', { id: order.id }))[0].status).toBe(
    'EXPIRED',
  )
})
it('reminder dedup and no-show', async () => {
  const desk = await agent('desk')
  const d = { roomTypeId: 2, guests: 1, checkIn: day(1), checkOut: day(2) }
  const { body: v } = await desk.post('/quotes', d).expect(200)
  const { body: b } = await desk
    .post('/bookings', { ...contact, ...d, expectedTotal: v.total, policyVersion: v.policyVersion })
    .expect(201)
  await transaction(reminders)
  await transaction(reminders)
  expect(
    await q(
      "select id from notifications_outbox where template='ARRIVAL' and json_value(payload,'$.code')=@code",
      { code: b.code },
    ),
  ).toHaveLength(1)
  await q('update bookings set check_in=@a,check_out=@b where id=@id', {
    id: b.id,
    a: day(-3),
    b: day(-2),
  })
  await transaction(expire)
  expect((await desk.get('/bookings/' + b.id)).body.status).toBe('NO_SHOW')
  expect(
    await q('select room_id from room_nights where booking_item_id=@id', { id: b.itemId }),
  ).toHaveLength(0)
})
it('unverified account cannot book', async () => {
  const a = await agent()
  const username = 'u' + random().slice(0, 10),
    password = random()
  const { vi } = await import('vitest')
  const spy = vi.spyOn(console, 'info').mockImplementation(() => {})
  try {
    await a
      .post('/auth/register', {
        username,
        password,
        confirmPassword: password,
        fullName: 'An An',
        phone: '0900000000',
        birthDate: '2000-01-01',
        email: username + '@example.test',
        acceptPolicy: true,
      })
      .expect(201)
    const customer = await agent(username, password)
    await customer
      .post('/bookings', {
        ...contact,
        roomTypeId: 2,
        checkIn: day(3),
        checkOut: day(4),
        guests: 1,
        expectedTotal: 400000,
        policyVersion: 1,
      })
      .expect(403)
  } finally {
    spy.mockRestore()
  }
})
