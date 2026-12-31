import { beforeEach, expect, it, vi } from 'vitest'
import express from 'express'
import request from 'supertest'
import { ZodError } from 'zod'
const state = vi.hoisted(() => ({
  book: {},
  challenge: null,
  sent: [],
  guests: [],
  moved: null,
  rate: { n: 0, elapsed: null },
  rooms: [],
  occupied: [],
  owner: 'owner@example.test',
}))
vi.mock('../src/config.js', () => ({
  env: { EMAIL_PROVIDER: 'smtp', OTP_HMAC_KEY: 'arrival-test-key-not-a-production-secret' },
}))
vi.mock('../src/providers/mail.js', () => ({ send: vi.fn(async (...args) => state.sent.push(args)) }))
vi.mock('../src/repositories/sql.js', () => {
  const q = async (statement, p = {}) => {
    const sql = await import('../src/repositories/arrival.js')
    const staff = await import('../src/repositories/staff.js')
    const inv = await import('../src/repositories/inventory.js')
    if (
      statement === inv.overdueBookings ||
      statement === inv.expirePayments ||
      statement === inv.lockType ||
      statement.includes('insert audit_logs')
    )
      return []
    if (statement === inv.bookingSummary + inv.ownedBooking)
      return p.id === state.book.id ? [{ ...state.book }] : []
    if (statement === sql.ownerEmail) return state.owner ? [{ email: state.owner }] : []
    if (statement === sql.rate) return [state.rate]
    if (statement === sql.issue) {
      state.challenge = {
        id: 1,
        destination: p.mail,
        nonce: p.nonce,
        otp_hmac: p.digest,
        attempts: 0,
        used: false,
      }
      state.rate = { n: state.rate.n + 1, elapsed: 0 }
      return [{ id: 1 }]
    }
    if (statement === sql.active)
      return state.challenge && !state.challenge.used && state.challenge.attempts < 5
        ? [state.challenge]
        : []
    if (statement === sql.attempt) {
      state.challenge.attempts++
      state.challenge.used = !!p.ok || state.challenge.attempts === 5
      return []
    }
    if (statement === sql.invalidate) {
      state.challenge.used = true
      return []
    }
    if (statement === inv.availableRooms) {
      expect(p.ignore).toBe(state.book.id)
      expect(p.b).toBe(state.book.checkOut)
      expect(p.type).toBe(state.book.roomTypeId)
      return state.rooms
    }
    if (statement === sql.occupied) return state.occupied.map((room_id) => ({ room_id }))
    if (statement === staff.moveRoom) {
      state.moved = p
      return []
    }
    if (statement === staff.recordGuest) {
      state.guests.push(p)
      return []
    }
    if (statement === inv.transition) {
      state.book.status = p.status
      return []
    }
    throw Error('Unexpected query: ' + statement)
  }
  return { q, transaction: (fn) => fn(q) }
})
import { arrival, arrivalDigest } from '../src/services/arrival.js'
import { bookingView } from '../src/services/inventory.js'
import { day } from '../src/services/core.js'
import { send } from '../src/providers/mail.js'
const app = express()
app.use(express.json(), (r, _s, next) => {
  r.user = { id: 99, role: r.get('role') || 'RECEPTIONIST' }
  next()
})
arrival(app)
app.use((e, _r, res, _next) =>
  res.status(e instanceof ZodError ? 400 : e.status || 500).json({ message: e.message }),
)
const a = request(app),
  url = '/bookings/12'
const issue = () => a.post(url + '/checkin-otp').send({})
const otp = () => state.sent.at(-1)[2].match(/OTP nhận phòng: (\d{6})/)[1]
const payload = (code) => ({
  bookingCode: 'VNTEST',
  roomId: 2,
  otp: code,
  guests: [{ name: 'Nguyễn Văn A', verified: true }],
  reason: 'Kiểm thử nhận sớm',
})
const checkin = (data) => a.post(url + '/checkin').send(data)
beforeEach(() => {
  state.book = {
    id: 12,
    user_id: 5,
    code: 'VNTEST',
    guest_name: 'Nguyễn Văn A',
    guest_email: 'untrusted@example.test',
    arrival_email: 'owner@example.test',
    guest_count: 1,
    roomTypeId: 3,
    roomId: 1,
    roomNumber: '101',
    itemId: 17,
    checkIn: day(),
    checkOut: day(2),
    status: 'CONFIRMED',
    qr_checkout: true,
    qr_status: 'RECEIVED',
    policy_snapshot: '{"checkIn":14,"allowEarly":true}',
  }
  state.rooms = [
    { id: 1, room_number: '101', housekeeping_status: 'DIRTY' },
    { id: 2, room_number: '102', housekeeping_status: 'CLEAN' },
    { id: 3, room_number: '103', housekeeping_status: 'CLEAN' },
  ]
  state.occupied = [3]
  state.owner = 'owner@example.test'
  state.rate = { n: 0, elapsed: null }
  state.sent = []
  state.challenge = null
  state.guests = []
  state.moved = null
})
it('hides internal reservation until arrival, but retains the original DB object', () => {
  expect(bookingView(state.book)).toMatchObject({ roomId: null, roomNumber: null })
  expect(bookingView(state.book)).not.toHaveProperty('arrival_email')
  expect(state.book.roomId).toBe(1)
})
it('blocks customers and housekeeping, rejects unconfirmed or unreceived QR', async () => {
  await a
    .post(url + '/checkin-otp')
    .set('role', 'CUSTOMER')
    .send({})
    .expect(403)
  await a
    .get(url + '/checkin-rooms')
    .set('role', 'HOUSEKEEPING')
    .expect(403)
  state.book.status = 'PENDING_PAYMENT'
  await issue().expect(409)
  state.book.status = 'CONFIRMED'
  state.book.qr_status = 'REPORTED'
  await issue().expect(409)
  expect(state.sent).toHaveLength(0)
})
it('sends to verified owner only, stores HMAC and applies rate limit', async () => {
  await issue().expect(200)
  expect(state.sent[0][0]).toBe('owner@example.test')
  expect(state.challenge.otp_hmac).toBe(arrivalDigest(12, state.challenge.nonce, otp()))
  expect(state.challenge.otp_hmac).not.toBe(otp())
  await issue().expect(429)
  expect(arrivalDigest(13, state.challenge.nonce, otp())).not.toBe(state.challenge.otp_hmac)
})
it('refuses an email change or SMTP failure', async () => {
  state.owner = 'changed@example.test'
  await issue().expect(409)
  state.owner = 'owner@example.test'
  vi.mocked(send).mockRejectedValueOnce(Error('SMTP failure'))
  await issue().expect(503)
  expect(state.challenge.used).toBe(true)
})
it('checks room across the entire remaining stay, verifies identity and atomically consumes OTP', async () => {
  expect((await a.get(url + '/checkin-rooms').expect(200)).body.items).toEqual([
    { id: 2, roomNumber: '102' },
  ])
  await checkin(payload('123456')).expect(400)
  await issue().expect(200)
  await checkin({ ...payload(otp()), bookingCode: 'WRONG' }).expect(422)
  await checkin({ ...payload(otp()), guests: [{ name: 'Người khác', verified: true }] }).expect(422)
  await checkin({ ...payload(otp()), guests: [{ name: 'Nguyễn Văn A', verified: false }] }).expect(400)
  await checkin({ ...payload(otp()), roomId: 1 }).expect(409)
  await checkin({ ...payload(otp()), roomId: 3 }).expect(409)
  await checkin(payload(otp())).expect(200)
  expect(state.challenge.used).toBe(true)
  expect(state.book.status).toBe('CHECKED_IN')
  expect(state.moved.room).toBe(2)
  expect(state.guests).toHaveLength(1)
  await checkin(payload(otp())).expect(409)
})
it('locks the challenge after five wrong codes and refuses the right code afterwards', async () => {
  await issue().expect(200)
  const wrong = otp() === '000000' ? '000001' : '000000'
  for (let i = 0; i < 5; i++) await checkin(payload(wrong)).expect(400)
  expect(state.challenge.attempts).toBe(5)
  await checkin(payload(otp())).expect(400)
  expect(state.book.status).toBe('CONFIRMED')
})
it('rejects future and expired stays', async () => {
  state.book.checkIn = day(1)
  await issue().expect(409)
  state.book.checkIn = day(-2)
  state.book.checkOut = day()
  await issue().expect(409)
})
