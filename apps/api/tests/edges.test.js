import { afterAll, it, expect, vi } from 'vitest'
import { agent } from './helper.js'
import { q, close } from '../src/repositories/sql.js'
import { day, random } from '../src/services/core.js'
import { eventFor, sign, settle } from '../src/services/finance.js'
import { dispatch } from '../src/jobs/worker.js'
import { validate } from '../src/config.js'
import { put } from '../src/providers/storage.js'
import { app } from '../src/app.js'
import request from 'supertest'
afterAll(close)
it('demo safeguards, CSRF, broken image', async () => {
  const demo = {
    ...process.env,
    APP_MODE: 'demo',
    NODE_ENV: 'production',
    EMAIL_PROVIDER: 'disabled',
    FRONTEND_ORIGIN: 'https://demo.example.test',
    PUBLIC_API_URL: 'https://demo.example.test/api/v1',
    DB_WINDOWS: 'false',
    DB_TRUST_CERT: 'false',
    DB_USER: 'test',
    DB_PASSWORD: random(),
  }
  expect(validate(demo).demo).toBe(true)
  for (const opts of [
    { EMAIL_PROVIDER: 'console' },
    { DB_TRUST_CERT: 'true' },
    { PAYMENT_PROVIDERS: 'live' },
    { GOOGLE_ENABLED: 'true', GOOGLE_CLIENT_ID: '' },
    { SESSION_SECRET: 'x' },
    { APP_MODE: 'real' },
  ])
    expect(() => validate({ ...demo, ...opts })).toThrow()
  await expect(put(Buffer.from('invalid'), 'image/jpeg')).rejects.toThrow()
  await request(app)
    .post('/api/v1/auth/login')
    .set('Origin', 'https://bad.example.test')
    .send({})
    .expect(403)
})
it('late with no inventory, excess payment, refund limit and rejection', async () => {
  const a = await agent('guest1'),
    admin = await agent('admin')
  const d = { checkIn: day(277), checkOut: day(278), guests: 1, roomTypeId: 3 }
  const v = (await a.post('/quotes', d).expect(200)).body
  const tag = random(),
    body = {
      ...d,
      expectedTotal: v.total,
      policyVersion: v.policyVersion,
      guestName: 'Test test',
      guestEmail: 'test@example.test',
      guestPhone: '0900000000',
    }
  async function make() {
    return (await a.post('/bookings', body).expect(201)).body
  }
  async function pay(b) {
    const p = (
      await a.post('/bookings/' + b.id + '/payments', { provider: 'mock', method: 'MOMO' }).expect(201)
    ).body
    return (await q('select * from payments where id=@id', { id: p.id }))[0]
  }
  const b = await make(),
    p = await pay(b)
  await q('update bookings set expires_at=sysutcdatetime() where id=@id', { id: b.id })
  try {
    await q(
      "insert room_blocks(room_id,start_date,end_date,reason,created_by) select id,@a,@b,@tag,(select id from users where username='admin') from rooms where room_type_id=3",
      { a: d.checkIn, b: d.checkOut, tag },
    )
    const ev = eventFor(p, 'SUCCESS')
    await settle(ev, sign(ev))
    const order = (await a.get('/bookings/' + b.id)).body
    expect(order.status).toBe('EXPIRED')
    expect(order.refunds[0].amount).toBe(v.total)
    await admin.post('/payments/' + p.id + '/refunds', { amount: 1, reason: 'Trùng' }).expect(409)
    await admin
      .post('/refunds/' + order.refunds[0].id + '/reject', { reason: 'Kiểm tra đối soát' })
      .expect(200)
  } finally {
    await q("update room_blocks set status='ENDED' where reason=@tag", { tag })
  }
  const b2 = await make(),
    p1 = await pay(b2)
  await a.post('/demo/payments/' + p1.id + '/action', { scenario: 'FAILURE' }).expect(200)
  const p2 = await pay(b2)
  await a.post('/demo/payments/' + p2.id + '/action', { scenario: 'SUCCESS' }).expect(200)
  const extra = eventFor(p1, 'SUCCESS')
  await settle(extra, sign(extra))
  const order = (await a.get('/bookings/' + b2.id)).body
  expect(order.paid).toBe(v.total)
  expect(order.refunds).toHaveLength(1)
  await a.post('/bookings/' + b2.id + '/cancel', { reason: 'Test' }).expect(200)
})
it('outbox delivery failure persists and retries', async () => {
  const tag = random()
  await q(
    "insert notifications_outbox(template,recipient,payload,dedup_key,next_retry_at) values('TEST','outbox@example.test','{}',@tag,dateadd(year,-10,sysutcdatetime()))",
    { tag },
  )
  const fail = vi.fn(async () => {
    throw Error('Unavailable')
  })
  await dispatch(fail, 'TEST')
  const [row] = await q('select * from notifications_outbox where dedup_key=@tag', { tag })
  expect(row.attempts).toBe(1)
  expect(row.status).toBe('PENDING')
  expect(row.next_retry_at).toBeTruthy()
})
it('login limits', async () => {
  const attemptUser = 'missing_' + Date.now()
  const a = await agent()
  for (let i = 0; i < 5; i++)
    await a.post('/auth/login', { username: attemptUser, password: 'wrong' }).expect(401)
  await a.post('/auth/login', { username: attemptUser, password: 'wrong' }).expect(429)
})
