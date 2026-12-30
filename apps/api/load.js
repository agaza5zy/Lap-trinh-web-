import request from 'supertest'
import { env } from './src/config.js'
import { app } from './src/app.js'
import { q, transaction, close } from './src/repositories/sql.js'
import { day, random, hash, mac } from './src/services/core.js'
import { expire } from './src/services/inventory.js'
if (!env.DB_NAME.endsWith('_Test') || env.demo) throw Error('Test DB only')
const path = '/api/v1',
  agent = request.agent(app)
const tag = random()
try {
  agent.set('X-CSRF-Token', (await agent.get(path + '/auth/csrf')).body.token)
  await agent
    .post(path + '/auth/login')
    .send({ username: 'guest1', password: env.SEED_GUEST1_PASSWORD })
    .expect(200)
  const clients = Array.from({ length: 50 }, (_, i) => ({
    user: 'load' + tag.slice(0, 12) + i,
    sid: random(),
    csrf: random(),
  }))
  await transaction(async (run) => {
    for (const c of clients)
      await run(
        `if not exists(select 1 from users where username=@u) begin
insert users(username,email,full_name,phone,birth_date,email_verified_at) values(@u,concat(@u,'@example.test'),'Load Test','0900000000','20000101',sysutcdatetime())
insert user_roles values(scope_identity(),'CUSTOMER') end
insert sessions(user_id,token_hash,expires_at,last_seen_at) select id,@hash,dateadd(minute,5,sysutcdatetime()),sysutcdatetime() from users where username=@u`,
        { u: c.user, hash: hash(c.sid) },
      )
  })
  const req = (i, method, url) =>
    (method === 'get' ? request(app).get(path + url) : request(app).post(path + url))
      .set('Cookie', 'sid=' + clients[i].sid + '; csrf=' + clients[i].csrf)
      .set('X-CSRF-Token', mac(clients[i].csrf))
  const input = { roomTypeId: 4, guests: 1, checkIn: day(110), checkOut: day(111) }
  const v = (
    await agent
      .post(path + '/quotes')
      .send(input)
      .expect(200)
  ).body

  async function measure(label, fn) {
    const rows = await Promise.all(
      Array.from({ length: 50 }, async (_, i) => {
        const t = performance.now()
        const res = await fn(i)
        return { ms: performance.now() - t, status: res.status }
      }),
    )
    const errors = rows.filter((r) => r.status >= 400)
    console.log(
      label,
      'p95',
      Math.round(rows.sort((a, b) => a.ms - b.ms)[47].ms),
      'ms',
      'errors',
      errors.length,
      errors[0]?.status,
    )
    if (errors.length) process.exitCode = 1
  }
  if (process.argv.includes('--read'))
    await measure('read', (i) => req(i, 'get', '/availability').query(input))
  else
    await measure('write', (i) =>
      req(i, 'post', '/bookings')
        .set('Idempotency-Key', random())
        .send({
          ...input,
          note: tag,
          guestName: 'Load Test',
          guestEmail: 'load@example.test',
          guestPhone: '0900000000',
          expectedTotal: v.total,
          policyVersion: v.policyVersion,
        }),
    )
} finally {
  await q(
    "update bookings set expires_at=sysutcdatetime() where note=@tag and status='PENDING_PAYMENT'",
    { tag },
  )
  await transaction(expire)
  await q(
    'update sessions set revoked_at=sysutcdatetime() where user_id in (select id from users where username like @prefix)',
    { prefix: 'load' + tag.slice(0, 12) + '%' },
  )
  await close()
}
