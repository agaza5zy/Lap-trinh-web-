import { beforeEach, expect, it, vi } from 'vitest'
import express from 'express'
import request from 'supertest'
const store = vi.hoisted(() => ({ enabled: false, rows: [], audits: [] }))
vi.mock('../src/repositories/sql.js', () => ({
  q: vi.fn(async (sql, p = {}) => {
    const queries = await import('../src/repositories/experience.js')
    if (sql === queries.settings) return [{ enabled: store.enabled, bidv: 1, momo: 1 }]
    if (sql === queries.toggle) {
      store.enabled = Boolean(p.enabled)
      return []
    }
    if (sql === queries.byToken)
      return store.rows
        .filter((x) => x.access_hash === p.hash)
        .map(({ access_hash: _secret, ...row }) => row)
    if (sql === queries.byId) return store.rows.filter((x) => x.id === p.id)
    if (sql === queries.insert) {
      const row = {
        id: store.rows.length + 1,
        code: p.code,
        access_hash: p.hash,
        booking_id: p.booking,
        method: p.method,
        amount: 5000,
        status: 'CREATED',
      }
      store.rows.push(row)
      return [{ id: row.id }]
    }
    if (sql === queries.report) {
      store.rows.find((x) => x.id === p.id).status = 'REPORTED'
      return []
    }
    for (const [action, statement] of Object.entries(queries.transitions)) {
      if (sql === statement) {
        store.rows.find((x) => x.id === p.id).status = {
          receive: 'RECEIVED',
          refund: 'REFUNDED',
          reject: 'REJECTED',
        }[action]
        return []
      }
    }
    if (sql.includes('insert audit_logs')) {
      store.audits.push(p)
      return []
    }
    throw Error('Unexpected mock query')
  }),
  transaction: async (fn) => fn((await import('../src/repositories/sql.js')).q),
}))
import { experience } from '../src/services/experience.js'
import { ZodError } from 'zod'
const app = express()
app.use(express.json(), (r, _s, next) => {
  if (r.get('x-test-role')) r.user = { role: r.get('x-test-role'), id: 1 }
  next()
})
experience(app)
app.use((err, _r, res, _next) =>
  res.status(err instanceof ZodError ? 400 : err.status || 500).json({ error: err.message }),
)
const a = request(app),
  key = 'a'.repeat(64)
const create = (d = {}) =>
  a.post('/experience/create').send({ method: 'BIDV', token: key, consent: true, ...d })
const admin = (d, role = 'ADMIN') =>
  a.post('/admin/experience/transfers/1').set('x-test-role', role).send(d)
beforeEach(() => {
  store.enabled = false
  store.rows = []
  store.audits = []
})
it('disabled by default and requires consent; amount fixed server-side', async () => {
  await create().expect(409)
  store.enabled = true
  await create({ consent: false }).expect(400)
  await create({ amount: 100 }).expect(400)
  const r = await create().expect(201)
  expect(r.body.amount).toBe(5000)
  await create().expect(201)
  expect(store.rows).toHaveLength(1)
})
it('public reporting never confirms; admin-only transitions with exact amount', async () => {
  store.enabled = true
  await create().expect(201)
  await a
    .post('/experience/status')
    .send({ token: 'b'.repeat(64) })
    .expect(404)
  const r = await a.post('/experience/report').send({ token: key }).expect(200)
  expect(r.body.status).toBe('REPORTED')
  const receive = { action: 'receive', reference: 'BANK-123', amount: 5000, confirm: true }
  await admin(receive, 'CUSTOMER').expect(403)
  await admin({ ...receive, amount: 4000 }).expect(400)
  await admin({ action: 'refund', reference: 'RETURN-123', amount: 5000, confirm: true }).expect(409)
  await admin(receive).expect(200)
  await admin(receive).expect(409)
  const f = await admin({
    action: 'refund',
    reference: 'RETURN-123',
    amount: 5000,
    confirm: true,
  }).expect(200)
  expect(f.body.status).toBe('REFUNDED')
  expect(store.audits).toHaveLength(2)
})
