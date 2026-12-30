import { afterAll, it, expect, vi } from 'vitest'
import { agent } from './helper.js'
import { q, close } from '../src/repositories/sql.js'
import { random } from '../src/services/core.js'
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
it('standalone transfer creation and public QR are retired', async () => {
  const a = await agent('guest1')
  await a.post('/experience/create', {}).expect(410)
  await a.get('/experience/qr/BIDV').expect(410)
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
