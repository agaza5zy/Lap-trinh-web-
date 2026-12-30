import { beforeEach, expect, it, vi } from 'vitest'
import express from 'express'
import request from 'supertest'
const store = vi.hoisted(() => ({ enabled: false, rows: [], bookings: [], audits: [] }))
vi.mock('../src/repositories/sql.js', () => ({
  q: vi.fn(async (sql, p = {}) => {
    const x = await import('../src/repositories/experience.js')
    const i = await import('../src/repositories/inventory.js')
    if (sql === x.settings) return [{ enabled: store.enabled, bidv: 1, momo: 1 }]
    if (sql === x.toggle) {
      expect(typeof p.enabled).toBe('number')
      store.enabled = Boolean(p.enabled)
      return []
    }
    if (sql === i.bookingSummary + i.ownedBooking)
      return store.bookings
        .filter((b) => b.id === p.id && (p.staff || b.user_id === p.uid))
        .map((b) => ({ ...b }))
    if (sql === i.overdueBookings)
      return store.bookings
        .filter((b) => b.status === 'PENDING_PAYMENT' && Date.parse(b.expiresAt) <= Date.now())
        .map((b) => ({ ...b }))
    if (sql === i.expirePayments) return []
    if (sql === i.transition) {
      store.bookings.find((b) => b.id === p.id).status = p.status
      return []
    }
    if (sql === x.extendHold) {
      store.bookings.find((b) => b.id === p.id).expiresAt = new Date(Date.now() + 86400000).toISOString()
      return []
    }
    if (sql === x.byBooking)
      return store.rows
        .filter((r) => r.booking_id === p.booking && r.is_booking_payment)
        .map(({ access_hash: _h, ...r }) => ({ ...r }))
    if (sql === x.byId || sql === x.receiptById)
      return store.rows.filter((r) => r.id === p.id).map((r) => ({ ...r }))
    if (sql === x.byToken)
      return store.rows.filter((r) => r.access_hash === p.hash).map((r) => ({ ...r }))
    if (sql === x.insertBooking) {
      store.rows.push({
        id: store.rows.length + 1,
        code: p.code,
        access_hash: p.hash,
        booking_id: p.booking,
        method: p.method,
        amount: 5000,
        status: 'CREATED',
        is_booking_payment: 1,
      })
      return []
    }
    if (sql === x.report) {
      store.rows.find((r) => r.id === p.id).status = 'REPORTED'
      return []
    }
    if (Object.values(x.image).includes(sql)) return [{ image: 'aGVsbG8=', mime: 'image/png' }]
    for (const [action, statement] of Object.entries(x.transitions))
      if (sql === statement) {
        const r = store.rows.find((r) => r.id === p.id)
        r.status = { receive: 'RECEIVED', refund: 'REFUNDED', reject: 'REJECTED' }[action]
        if (action === 'receive') r.receipt_ref = p.ref
        return []
      }
    if (sql.includes('insert audit_logs')) {
      store.audits.push(p)
      return []
    }
    throw Error('Unexpected mock query: ' + sql)
  }),
  transaction: async (fn) => fn((await import('../src/repositories/sql.js')).q),
}))
import { experience } from '../src/services/experience.js'
import { ZodError } from 'zod'
const app = express()
app.use(express.json(), (r, _s, next) => {
  if (r.get('x-test-role'))
    r.user = {
      role: r.get('x-test-role'),
      id: Number(r.get('x-test-id') || 1),
      verified: true,
      username: 'test',
    }
  next()
})
experience(app)
app.use((err, _r, res, _next) =>
  res.status(err instanceof ZodError ? 400 : err.status || 500).json({ error: err.message }),
)
const a = request(app),
  url = '/bookings/1'
const create = (d = {}, uid = 1) =>
  a
    .post(url + '/qr-payment')
    .set('x-test-role', 'CUSTOMER')
    .set('x-test-id', String(uid))
    .send({ method: 'BIDV', consent: true, ...d })
const report = () =>
  a
    .post(url + '/qr-report')
    .set('x-test-role', 'CUSTOMER')
    .send({ confirm: true })
const admin = (d, role = 'ADMIN') =>
  a.post('/admin/experience/transfers/1').set('x-test-role', role).send(d)
const receive = { action: 'receive', reference: 'BANK-123', amount: 5000, confirm: true }
const refund = { action: 'refund', reference: 'RETURN-123', amount: 5000, confirm: true }
beforeEach(() => {
  store.enabled = false
  store.rows = []
  store.audits = []
  store.bookings = [
    {
      id: 1,
      user_id: 1,
      code: 'BOOK1',
      status: 'PENDING_PAYMENT',
      qr_checkout: 1,
      expiresAt: new Date(Date.now() + 900000).toISOString(),
    },
  ]
})
it('requires auth, consent, ownership, enabled and fixed amount; one QR per order', async () => {
  await a.get(url + '/qr-payment').expect(401)
  await create().expect(409)
  store.enabled = true
  await create({ consent: false }).expect(400)
  await create({ amount: 800000 }).expect(400)
  await create({}, 2).expect(404)
  const r = await create().expect(201)
  expect(r.body.amount).toBe(5000)
  expect(r.body.transfer.access_hash).toBeUndefined()
  await create().expect(201)
  await create({ method: 'MOMO' }).expect(409)
  expect(store.rows).toHaveLength(1)
  await a
    .get(url + '/qr-image')
    .set('x-test-role', 'CUSTOMER')
    .expect(200)
  await a
    .get(url + '/qr-image')
    .set('x-test-role', 'CUSTOMER')
    .set('x-test-id', '2')
    .expect(404)
})
it('report does not confirm; only admin receives exact amount then manually records refund', async () => {
  store.enabled = true
  await create().expect(201)
  const r = await report().expect(200)
  expect(r.body.transfer.status).toBe('REPORTED')
  expect(r.body.bookingStatus).toBe('PENDING_PAYMENT')
  expect(Date.parse(r.body.expiresAt)).toBeGreaterThan(Date.now() + 23 * 3600000)
  await admin(receive, 'CUSTOMER').expect(403)
  await admin({ ...receive, amount: 4000 }).expect(400)
  await admin(refund).expect(409)
  await admin(receive).expect(200)
  expect(store.bookings[0].status).toBe('CONFIRMED')
  await admin(receive).expect(409)
  await admin({ ...refund, reference: receive.reference }).expect(409)
  await admin(refund).expect(200)
  expect(store.bookings[0].status).toBe('CANCELLED')
})
it('late receipt never resurrects an expired order', async () => {
  store.enabled = true
  await create().expect(201)
  store.bookings[0].expiresAt = new Date(Date.now() - 1000).toISOString()
  await a
    .get(url + '/qr-image')
    .set('x-test-role', 'CUSTOMER')
    .expect(404)
  await report().expect(200)
  await admin(receive).expect(200)
  expect(store.bookings[0].status).toBe('EXPIRED')
  expect(store.rows[0].status).toBe('RECEIVED')
})
it('old orders and standalone creation cannot initiate real payment', async () => {
  store.enabled = true
  store.bookings[0].qr_checkout = 0
  await create().expect(409)
  await a.post('/experience/create').send({}).expect(410)
  await a.get('/experience/qr/BIDV').expect(410)
})
it('admin toggles existing QR configuration only', async () => {
  const toggle = (enabled, role = 'ADMIN') =>
    a.post('/admin/experience/config').set('x-test-role', role).send({ enabled, confirm: true })
  await toggle(true, 'CUSTOMER').expect(403)
  expect((await toggle(true).expect(200)).body.enabled).toBe(true)
  expect((await toggle(false).expect(200)).body.enabled).toBe(false)
})
