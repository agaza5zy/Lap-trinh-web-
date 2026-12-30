import { it, expect, afterAll } from 'vitest'
import { agent } from './helper.js'
import { q, close } from '../src/repositories/sql.js'
import { day, random } from '../src/services/core.js'
import { env } from '../src/config.js'
afterAll(close)
it('personal export is scoped and refresh cannot extend authentication age', async () => {
  const a = await agent('guest2')
  const uid = (await a.get('/me')).body.user.id
  await a.post('/me/privacy-requests', { kind: 'EXPORT' }).expect(202)
  await q(
    'update sessions set authenticated_at=dateadd(minute,-10,sysutcdatetime()) where user_id=@uid',
    { uid },
  )
  await a.post('/auth/refresh').expect(204)
  await a.post('/me/export').expect(403)
  await a.post('/auth/reauth', { password: 'not-correct' }).expect(403)
  await a.post('/auth/reauth', { password: env.SEED_GUEST2_PASSWORD }).expect(200)
  const { body } = await a.post('/me/export').expect(200)
  expect(body.profile[0].username).toBe('guest2')
  expect(JSON.stringify(body)).not.toMatch(/token_hash|password_hash|otp_hmac/)
  expect((await a.get('/me/privacy-requests')).body.items[0].processed_at).toBeTruthy()
})
it('stale admin cannot change roles or export revenue', async () => {
  const a = await agent('admin')
  const uid = (await a.get('/me')).body.user.id
  const path = '/admin/reports/export?from=' + day() + '&to=' + day()
  await q('update sessions set authenticated_at=null where user_id=@uid', { uid })
  await a.get(path).expect(403)
  await a.patch('/admin/staff/2', { role: 'RECEPTIONIST', status: 'ACTIVE' }).expect(403)
  await a.post('/auth/reauth', { password: env.SEED_ADMIN_PASSWORD }).expect(200)
  await a.get(path).expect(200)
})
it('same-day supply change preserves prior report period', async () => {
  const a = await agent('admin')
  const path = '/admin/rooms/20'
  const report = async (date) =>
    (await a.get('/admin/reports?from=' + date + '&to=' + date).expect(200)).body.available
  const previous = await report(day(-1)),
    now = await report(day())
  const [room] = await q("select top 1 id from rooms where room_number='140'")
  const url = path.slice(0, -2) + room.id
  try {
    await a.patch(url, { operational_status: 'OUT_OF_SERVICE' }).expect(200)
    expect(await report(day(-1))).toBe(previous)
    expect(await report(day())).toBe(now - 1)
  } finally {
    await a.patch(url, { operational_status: 'ACTIVE' }).expect(200)
  }
})
it('transfer rolls back when full and logs successful move', async () => {
  const a = await agent('admin'),
    root = '/admin/staff-room-assignments',
    ids = []
  try {
    for (const [staff_id, room_id] of [
      [1, 4],
      [2, 5],
      [3, 5],
    ]) {
      const { body } = await a
        .post(root, { room_id, staff_id, start_date: day(17), end_date: day(20) })
        .expect(200)
      ids.push(body.id)
    }
    const move = { start_date: day(18), room_id: 5, reason: 'Đổi tầng' }
    await a.post(root + '/' + ids[0] + '/transfer', move).expect(409)
    const [old] = await q(
      'select convert(char(10),end_date,23) finish from staff_room_assignments where id=@id',
      { id: ids[0] },
    )
    expect(old.finish).toBe(day(20))
    const { body } = await a.post(root + '/' + ids[0] + '/transfer', { ...move, room_id: 6 }).expect(200)
    ids.push(body.id)
    expect((await a.get('/admin/transfers')).body.items[0].new_id).toBe(body.id)
  } finally {
    for (const id of ids) await a.patch(root + '/' + id, {}).expect(200)
  }
})
it('alert deduplication, resolution and controlled outbox retry', async () => {
  const a = await agent('admin'),
    d = await agent('desk')
  const [mail] = await q(
    "insert notifications_outbox(template,recipient,payload,dedup_key,status) output inserted.id values('TEST_ALERT','demo@example.test','{}',@tag,'FAILED')",
    { tag: random() },
  )
  await d.post('/admin/reconcile').expect(403)
  await a.post('/admin/reconcile').expect(200)
  await a.post('/admin/reconcile').expect(200)
  const alerts = await q(
    "select id from reconciliation_alerts where target_id=@id and kind='MAIL_FAILED'",
    { id: mail.id },
  )
  expect(alerts.length).toBe(1)
  const path = '/admin/alerts/' + alerts[0].id
  await a.patch(path, { reason: 'Chưa sửa' }).expect(409)
  await a.patch('/admin/outbox/' + mail.id, {}).expect(200)
  await a.patch(path, { reason: 'Đã xếp lại thư' }).expect(200)
})
it('search is global, owner scoped, shift filter enforces actor', async () => {
  const a = await agent('desk'),
    other = await agent('guest2'),
    customer = await agent('guest1')
  const url = '/bookings?search='
  const v = (
    await a.post('/quotes', { roomTypeId: 2, checkIn: day(100), checkOut: day(101), guests: 1 })
  ).body
  const tag = random().slice(0, 12)
  const { body: b } = await customer
    .post('/bookings', {
      roomTypeId: 2,
      checkIn: day(100),
      checkOut: day(101),
      guests: 1,
      expectedTotal: v.total,
      policyVersion: v.policyVersion,
      guestName: 'Test ' + tag,
      guestPhone: '0900000000',
      guestEmail: 'a@example.test',
    })
    .expect(201)
  try {
    expect((await a.get(url + tag + '&pageSize=1').expect(200)).body.items[0].id).toBe(b.id)
    expect((await other.get(url + tag)).body.total).toBe(0)
    await a.get('/staff/dashboard?shift=2147483600').expect(403)
    await other.get('/bookings?shift=1').expect(403)
  } finally {
    await a.post('/bookings/' + b.id + '/cancel', { reason: 'Kiểm tra' }).expect(200)
  }
})

it('calendar agrees with nightly availability and rejects invalid months', async () => {
  const a = await agent()
  const checkIn = day(15),
    checkOut = day(16)
  const { body } = await a
    .get('/availability?checkIn=' + checkIn + '&checkOut=' + checkOut + '&guests=1')
    .expect(200)
  const room = body.items[0]
  const path = '/rooms/' + room.roomTypeId + '/calendar?month='
  const {
    body: { days },
  } = await a.get(path + checkIn.slice(0, 7)).expect(200)
  expect(days.find((d) => d.date === checkIn)).toMatchObject({
    price: room.nightly[0].price,
    availableCount: room.availableCount,
  })
  await a.get(path + '2026-13').expect(400)
})
