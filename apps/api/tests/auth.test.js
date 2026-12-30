import { hash, random } from '../src/services/core.js'
import { it, expect, afterAll, vi } from 'vitest'
import { agent } from './helper.js'
import { q, close, transaction } from '../src/repositories/sql.js'
import { claims, resolveIdentity, consumeState } from '../src/providers/google.js'
import { generateKeyPair, SignJWT } from 'jose'
import request from 'supertest'
import { app } from '../src/app.js'
afterAll(close)
it('register otp reset session and csrf', async () => {
  const a = await agent(),
    spy = vi.spyOn(console, 'info').mockImplementation(() => {})
  try {
    const username = 'u' + Date.now(),
      email = username + '@example.test',
      password = crypto.randomUUID()
    const d = {
      username,
      email,
      password,
      confirmPassword: password,
      fullName: 'An Hà',
      phone: '0900000000',
      birthDate: '1998-01-01',
      acceptPolicy: true,
    }
    await request(app).post('/api/v1/auth/register').send(d).expect(403)
    await a.post('/auth/register', { ...d, role: 'ADMIN' }).expect(400)
    const { body } = await a.post('/auth/register', d).expect(201)
    const otp = spy.mock.calls.at(-1).at(-1)
    expect(JSON.stringify(body)).not.toContain(otp)
    await a.post('/auth/register', { ...d, username: username.toUpperCase() }).expect(409)
    await a.post('/auth/verify-email', { email, otp: 'abcdef' }).expect(400)
    await a.post('/auth/verify-email', { email, otp }).expect(204)
    await a.post('/auth/verify-email', { email, otp }).expect(400)
    const b = await agent(username, password)
    await b.get('/me').expect(200)
    await q('update auth_challenges set created_at=dateadd(minute,-2,created_at) where user_id=@id', {
      id: body.userId,
    })
    await a.post('/auth/forgot', { identifier: username }).expect(202)
    const reset = await a
      .post('/auth/verify-otp', { identifier: username, otp: spy.mock.calls.at(-1).at(-1) })
      .expect(200)
    const payload = { ...reset.body, newPassword: crypto.randomUUID() }
    await a.post('/auth/reset', payload).expect(204)
    await a.post('/auth/reset', payload).expect(400)
    await b.get('/me').expect(401)
  } finally {
    spy.mockRestore()
  }
})
it('Google OIDC signed fixture and disabled providers', async () => {
  const a = await agent()
  for (const provider of ['apple', 'google']) await a.get('/auth/' + provider + '/start').expect(404)
  const { publicKey, privateKey } = await generateKeyPair('RS256')
  const sign = (exp, sub = '1') =>
    new SignJWT({ nonce: 'x', email: 'a@b.test', email_verified: true, sub })
      .setIssuedAt()
      .setProtectedHeader({ alg: 'RS256' })
      .setAudience('fixture')
      .setIssuer('https://accounts.google.com')
      .setExpirationTime(exp)
      .sign(privateKey)
  const valid = await sign('1m')
  const verify = (v, n = 'x') => claims(v, n, publicKey, 'fixture')
  expect((await verify(valid)).sub).toBe('1')
  for (const bad of [valid + 'x', await sign(1), await sign('1m', '')])
    await expect(verify(bad)).rejects.toThrow()
  await expect(verify(valid, 'wrong')).rejects.toThrow()
})
it('Google profile completion identity collision and linking guard', async () => {
  const data = {
    mail: crypto.randomUUID() + '@example.test',
    name: 'Google Test',
    sub: crypto.randomUUID(),
  }
  const user = await transaction((run) => resolveIdentity(run, data))
  const again = await transaction((run) => resolveIdentity(run, data))
  expect(again.id).toBe(user.id)
  expect(again.role).toBe('CUSTOMER')
  expect(again.username).toBeNull()
  expect(
    await transaction((run) => resolveIdentity(run, { ...data, sub: crypto.randomUUID() })),
  ).toBeNull()
  await expect(
    transaction((run) =>
      resolveIdentity(run, { ...data, sub: crypto.randomUUID() }, user.id, {
        id: user.id,
        role: 'ADMIN',
      }),
    ),
  ).rejects.toThrow()
})
it('OAuth state browser binding, one time', async () => {
  const s = random(),
    b = random()
  await q(
    "insert oauth_states values(@s,@b,'nonce','verifier',dateadd(minute,1,sysutcdatetime()),null)",
    { s: hash(s), b: hash(b) },
  )
  await expect(consumeState(s, random())).rejects.toThrow()
  expect((await consumeState(s, b)).nonce).toBe('nonce')
  await expect(consumeState(s, b)).rejects.toThrow()
})
