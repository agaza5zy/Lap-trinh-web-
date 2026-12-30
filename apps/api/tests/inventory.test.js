import { fork } from 'node:child_process'
import { once } from 'node:events'
import { it, expect, afterAll } from 'vitest'
import { q, close } from '../src/repositories/sql.js'
import { agent } from './helper.js'
import { day } from '../src/services/core.js'
import { price, dates } from '../src/services/inventory.js'
afterAll(close)
it('half open dates, holiday', () => {
  expect(dates(day(), day(1))).toHaveLength(1)
  expect(() => dates(day(-1), day(1))).toThrow()
  expect(price('2027-01-01', { base_price: 100 }, [], { holiday: 30, weekend: 20 })).toBe(130)
})
it('two guests last room, idempotency, ownership, expiry', async () => {
  const a = await agent('guest1'),
    b = await agent('guest2')
  const { items } = (await a.get('/rooms')).body
  expect(items).toHaveLength(4)
  const type = items.find((t) => t.code === 'SGL_DLX').id
  const d = { roomTypeId: type, checkIn: day(340), checkOut: day(341), guests: 1 }
  const tag = crypto.randomUUID()
  const p = { type, a: d.checkIn, b: d.checkOut, tag }
  await q(
    "insert room_blocks(room_id,start_date,end_date,reason,created_by) select id,@a,@b,@tag,(select id from users where username='admin') from rooms where room_type_id=@type and id<>(select max(id) from rooms where room_type_id=@type)",
    p,
  )
  try {
    const v = (await a.post('/quotes', d).expect(200)).body
    expect(v.availableCount).toBe(1)
    const body = {
      ...d,
      guestName: 'An An',
      guestEmail: 'a@example.test',
      guestPhone: '0900000000',
      expectedTotal: v.total,
      policyVersion: v.policyVersion,
      note: tag,
    }
    await a.post('/bookings', { ...body, expectedTotal: 1 }).expect(409)
    const workers = ['guest1', 'guest2'].map((u) =>
      fork(new URL('./contender.js', import.meta.url), [u, '--test-db'], {
        execArgv: [],
        env: { ...process.env, VITEST: 'true' },
      }),
    )
    const ready = await Promise.all(workers.map((w) => once(w, 'message')))
    expect(ready[0][0].spid).not.toBe(ready[1][0].spid)
    const result = await Promise.all(
      workers.map(async (w) => {
        const reply = once(w, 'message')
        w.send({ body, tag })
        return (await reply)[0]
      }),
    )
    expect(result.map((x) => x.status).sort()).toEqual([201, 409])
    const i = result.findIndex((x) => x.status === 201),
      id = result[i].body.id
    await [b, a][i].get('/bookings/' + id).expect(404)
    const desk = await agent('desk')
    const found = (
      await desk
        .get('/bookings')
        .query({ search: result[i].body.code, status: 'PENDING_PAYMENT' })
        .expect(200)
    ).body
    expect(found.total).toBe(1)
    expect(found.items[0].id).toBe(id)
    const mismatch = (
      await desk.get('/bookings').query({ search: result[i].body.code, status: 'CONFIRMED' }).expect(200)
    ).body
    expect(mismatch.total).toBe(0)
    const unauthorized = (
      await [b, a][i]
        .get('/bookings')
        .query({ search: result[i].body.code, status: 'PENDING_PAYMENT' })
        .expect(200)
    ).body
    expect(unauthorized.total).toBe(0)
    await desk.get('/bookings').query({ status: 'INVALID' }).expect(400)
    expect((await [a, b][i].post('/bookings', body, tag).expect(201)).body.id).toBe(id)
    await q('update bookings set expires_at=dateadd(second,-1,sysutcdatetime()) where id=@id', { id })
    await a.post('/quotes', d).expect(200)
  } finally {
    await q(
      "update room_blocks set status='ENDED' where reason=@tag; update bookings set expires_at=sysutcdatetime() where note=@tag and status='PENDING_PAYMENT'",
      { tag },
    )
  }
})
