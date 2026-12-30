import { it, expect, afterAll } from 'vitest'
import { agent } from './helper.js'
import { close } from '../src/repositories/sql.js'
import { day } from '../src/services/core.js'
afterAll(close)
it('price collision, staff lock and permissions', async () => {
  const a = await agent('admin'),
    desk = await agent('desk')
  await desk.get('/admin/audit').expect(403)
  const username = 'test' + Date.now(),
    password = crypto.randomUUID()
  const { body: u } = await a
    .post('/admin/staff', {
      username,
      password,
      email: username + '@example.test',
      full_name: 'Nhân viên',
      phone: '0900000000',
      role: 'HOUSEKEEPING',
    })
    .expect(200)
  const h = await agent(username, password)
  await h.get('/me').expect(200)
  await a.patch('/admin/staff/' + u.id, { role: 'HOUSEKEEPING', status: 'LOCKED' }).expect(200)
  await h.get('/me').expect(401)
  const d = {
    room_type_id: 2,
    start_date: day(240),
    end_date: day(241),
    kind: 'HOLIDAY',
    price: 123456,
    is_active: true,
  }
  const rule = (await a.post('/admin/price-rules', d).expect(200)).body
  try {
    await a.post('/admin/price-rules', d).expect(409)
    const { body: v } = await a
      .post('/quotes', { roomTypeId: 2, checkIn: day(240), checkOut: day(241), guests: 1 })
      .expect(200)
    expect(v.total).toBe(d.price)
  } finally {
    await a.patch('/admin/price-rules/' + rule.id, { ...d, is_active: false }).expect(200)
  }
  await a.get('/admin/rooms').expect(200)
  await a.get('/admin/payments').expect(200)
})
