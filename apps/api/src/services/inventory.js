import * as queriesSQL from '../repositories/inventory.js'
import { shiftCondition, checkShift } from '../repositories/operations.js'
import { z } from 'zod'
import { q, transaction } from '../repositories/sql.js'
import {
  id,
  day,
  check,
  endpoint,
  sales,
  name,
  phone,
  email,
  money,
  list,
  random,
  hash,
  audit,
} from './core.js'
export const key = (r) =>
  z
    .string()
    .regex(/^[\w-]{8,64}$/)
    .parse(r.get('Idempotency-Key'))
export const stay = {
  checkIn: z.iso.date(),
  checkOut: z.iso.date(),
  guests: z.coerce.number().int().min(1).max(20),
}
const quote = {
  ...stay,
  roomTypeId: id,
  voucherCode: z.string().trim().toUpperCase().max(30).optional(),
  quantity: z.literal(1).optional(),
}
const booking = z.strictObject({
  ...quote,
  guestName: name,
  guestPhone: phone,
  guestEmail: email,
  note: z.string().max(500).optional(),
  expectedTotal: money,
  policyVersion: id,
})
export const dates = (a, b) => {
  const days = (Date.parse(b) - Date.parse(a)) / 86400000
  check(
    a >= day() && a <= day(365) && days >= 1 && days <= 30,
    400,
    'DATES',
    'Chọn 1–30 đêm trong vòng 365 ngày tới',
  )
  return Array.from({ length: days }, (_, i) => day(i, Date.parse(a)))
}
export function price(date, t, rules, p) {
  const matches = (kind) =>
    rules.find((x) => x.room_type_id === t.id && x.kind === kind && x.a <= date && date <= x.b)?.price
  const special = ['01-01', '04-30', '05-01', '09-02'].includes(date.slice(5))
  const weekend = [5, 6].includes(new Date(date).getUTCDay())
  return Number(
    matches('HOLIDAY') ??
      (special
        ? Math.round((t.base_price * (100 + p.holiday)) / 100)
        : weekend
          ? (matches('WEEKEND') ?? Math.round((t.base_price * (100 + p.weekend)) / 100))
          : t.base_price),
  )
}
export const typesSQL = queriesSQL.publicTypes
export function optionsFor(settings) {
  return Object.entries({ BANK_QR: 'Chuyển khoản / QR', MOMO: 'Ví MoMo', VNPAY: 'VNPAY' })
    .filter(([method]) => settings[method] !== false)
    .map(([method, label]) => ({ method, label, provider: 'mock', isSimulated: true }))
}
export async function policy(run) {
  const [row] = await run(queriesSQL.readPolicy)
  return {
    hotelName: 'VNHotel',
    BANK_QR: true,
    MOMO: true,
    VNPAY: true,
    allowEarly: true,
    allowLate: true,
    ...JSON.parse(row.value),
    version: row.version,
  }
}
export async function lock(run, type) {
  await run(queriesSQL.lockType, { type })
}
export async function free(run, d, ignore = 0) {
  return run(queriesSQL.availableRooms, { type: d.roomTypeId || 0, a: d.checkIn, b: d.checkOut, ignore })
}
export async function quotes(run, d, ignore = 0, allocation = null) {
  const nights = dates(d.checkIn, d.checkOut)
  const p = await policy(run)
  const types = await run(typesSQL + queriesSQL.typeFilter, {
    g: d.guests,
    type: d.roomTypeId || 0,
  })
  const rules = await run(queriesSQL.activeRules)
  const available = await free(run, d, ignore)
  const out = []
  for (const t of types) {
    const rooms = available.filter((r) => r.room_type_id === t.id)
    if (allocation && rooms.length) allocation.push(rooms[0])
    const nightly = nights.map((date) => ({ date, price: price(date, t, rules, p) }))
    const subtotal = nightly.reduce((s, n) => s + n.price, 0)
    let discount = 0
    if (d.voucherCode) {
      const [v] = await run(queriesSQL.eligibleVoucher, {
        code: d.voucherCode,
        today: day(),
        type: t.id,
        total: subtotal,
        ignore,
      })
      check(v, 409, 'VOUCHER_UNAVAILABLE', 'Mã ưu đãi không còn hiệu lực')
      discount = Math.min(Number(v.max_discount), Math.floor((subtotal * v.percent_off) / 100))
    }
    out.push({
      ...t,
      amenities: JSON.parse(t.amenities || '[]'),
      roomTypeId: t.id,
      availableCount: rooms.length,
      nightly,
      subtotal,
      discount,
      total: subtotal - discount,
      currency: 'VND',
      policy: p,
      policyVersion: p.version,
    })
  }
  return out
}
export async function transition(run, b, status, r = {}, reason = '') {
  await run(queriesSQL.transition, {
    id: b.id,
    status,
    old: b.status,
    actor: r.user?.id,
    reason,
    today: day(),
  })
  await audit(run, r, status, b.id)
  if (b.guest_email && !b.qr_checkout) await notify(run, b, status)
  b.status = status
}
export function notify(run, b, template, ref = '') {
  return run(queriesSQL.enqueue, {
    template,
    email: b.guest_email,
    payload: JSON.stringify({
      code: b.code,
      total: b.total,
      checkIn: b.checkIn ?? b.check_in,
      checkOut: b.checkOut ?? b.check_out,
    }),
    key: b.id + '-' + template + '-' + ref,
  })
}
export async function expire(run) {
  const rows = await run(queriesSQL.overdueBookings)
  for (const b of rows) await transition(run, b, b.status === 'CONFIRMED' ? 'NO_SHOW' : 'EXPIRED')
  await run(queriesSQL.expirePayments)
}
export async function allocate(run, item, room, nightly) {
  await run(queriesSQL.allocate, { item, room, data: JSON.stringify(nightly) })
}
export const summary = queriesSQL.bookingSummary
export function bookingView(b) {
  const { arrival_email: unused, ...view } = b
  void unused
  if (!['CHECKED_IN', 'COMPLETED'].includes(b.status)) {
    view.roomId = null
    view.roomNumber = null
    view.cleaning = null
  }
  return view
}
export async function own(run, r, id = r.item) {
  const [b] = await run(summary + queriesSQL.ownedBooking, {
    id,
    staff: +(r.user.role !== 'CUSTOMER'),
    uid: r.user.id,
  })
  check(b, 404, 'NOT_FOUND', 'Không tìm thấy đơn')
  delete b.payload_hash
  delete b.idempotency_key
  return b
}
export function eligible(r) {
  check(
    r.user.verified && r.user.username,
    403,
    'EMAIL_NOT_VERIFIED',
    'Hãy xác minh email và hoàn thiện hồ sơ',
  )
}
async function create(r, d) {
  eligible(r)
  const token = key(r),
    uid = r.user.id,
    digest = hash(JSON.stringify(d))
  return transaction(async (run) => {
    await lock(run, d.roomTypeId)
    await expire(run)
    const [old] = await run(queriesSQL.replay, { uid, token })
    if (old) {
      check(old.payload_hash === digest)
      return bookingView(await own(run, r, old.id))
    }
    const rooms = []
    const [v] = await quotes(run, d, 0, rooms)
    check(v?.availableCount, 409, 'NO_AVAILABILITY', 'Không còn phòng phù hợp')
    check(
      v.total === d.expectedTotal && v.policyVersion === d.policyVersion,
      409,
      'PRICE_CHANGED',
      'Giá đã thay đổi, vui lòng xem lại',
    )
    const [room] = rooms
    const web = r.user.role === 'CUSTOMER'
    const [b] = await run(queriesSQL.createBooking, {
      code: 'VN' + random().slice(0, 12).toUpperCase(),
      owner: web ? uid : null,
      guest: d.guestName,
      phone: d.guestPhone,
      mail: d.guestEmail,
      arrivalEmail: web ? r.user.email : null,
      note: d.note,
      source: web ? 'WEB' : 'STAFF',
      a: d.checkIn,
      b: d.checkOut,
      guests: d.guests,
      status: web ? 'PENDING_PAYMENT' : 'CONFIRMED',
      room: room.id,
      type: d.roomTypeId,
      cid: r.cid,
      data: JSON.stringify(v.nightly),
      subtotal: v.subtotal,
      discount: v.discount,
      total: v.total,
      policy: JSON.stringify(v.policy),
      token,
      uid,
      digest,
      voucher: d.voucherCode,
    })
    return bookingView(await own(run, r, b.id))
  })
}
export const paging = {
  page: id.default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(50),
}
export function inventory(api) {
  endpoint(api, 'get', '/rooms', null, null, async () => list(await q(typesSQL)))
  endpoint(api, 'get', '/rooms/:id', null, null, async (r) => {
    const [t] = await q(typesSQL + queriesSQL.typeById, { id: r.item })
    check(t, 404, 'NOT_FOUND', 'Không tìm thấy phòng')
    return t
  })
  endpoint(
    api,
    'get',
    '/availability',
    null,
    z.strictObject({
      ...stay,
      ...paging,
      roomTypeId: id.optional(),
      quantity: z.coerce.number().min(1).max(1).optional(),
      maxPrice: z.coerce.number().optional(),
      amenity: z.string().optional(),
    }),
    async (r, d) =>
      list(
        (await quotes(q, d)).filter(
          (t) =>
            (!d.maxPrice || t.total <= d.maxPrice) && (!d.amenity || t.amenities.includes(d.amenity)),
        ),
        d.page,
        d.pageSize,
      ),
  )
  endpoint(api, 'post', '/quotes', null, z.strictObject(quote), async (r, d) => {
    const [v] = await quotes(q, d)
    check(v?.availableCount, 409, 'NO_AVAILABILITY', 'Không còn phòng')
    return v
  })
  endpoint(
    api,
    'get',
    '/rooms/:id/calendar',
    null,
    z.object({ month: z.string().regex(/^20\d\d-(0[1-9]|1[012])$/) }),
    async (r, d) => {
      const start = d.month + '-01',
        days = []
      const [type] = await q(typesSQL + queriesSQL.calendarType, { id: r.item })
      check(type, 404, 'NOT_FOUND', 'Không tìm thấy phòng')
      const rules = await q(queriesSQL.calendarRules)
      const p = await policy(q)
      const counts = new Map(
        (await q(queriesSQL.monthAvailability, { start, type: r.item, today: day() })).map((x) => [
          x.stay,
          x.availableCount,
        ]),
      )
      for (let i = 0; i < 31; i++) {
        const date = day(i, Date.parse(start))
        if (!date.startsWith(d.month)) break
        days.push({
          date,
          price: price(date, type, rules, p),
          availableCount: counts.get(date) || 0,
        })
      }
      return { days }
    },
  )
  endpoint(api, 'post', '/bookings', ['CUSTOMER'], booking, create, 201)
  endpoint(
    api,
    'get',
    '/bookings',
    sales,
    z.strictObject({
      ...paging,
      search: z.string().trim().max(120).default(''),
      shift: id.optional(),
      status: z
        .enum([
          'PENDING_PAYMENT',
          'CONFIRMED',
          'CHECKED_IN',
          'COMPLETED',
          'CANCELLED',
          'EXPIRED',
          'NO_SHOW',
        ])
        .optional(),
    }),
    async (r, d) => {
      const staff = +(r.user.role !== 'CUSTOMER')
      check(
        !d.shift || (staff && (await checkShift(q, r.user.id, d.shift))),
        403,
        'FORBIDDEN',
        'Chỉ xem được ca của mình',
      )
      const p = {
        staff,
        uid: r.user.id,
        search: d.search,
        status: d.status || '',
        shift: d.shift || 0,
        skip: (d.page - 1) * d.pageSize,
        limit: d.pageSize,
      }
      const where = queriesSQL.searchFilter + queriesSQL.bookingStatusFilter + shiftCondition
      const items = await q(
        summary + where + ' order by b.id desc offset @skip rows fetch next @limit rows only',
        p,
      )
      const [row] = await q(queriesSQL.searchCount + where, p)
      return { items: items.map(bookingView), page: d.page, pageSize: d.pageSize, total: row.total }
    },
  )
  endpoint(api, 'get', '/bookings/:id', sales, null, async (r) => {
    let b = await own(q, r)
    const p = { id: b.id }
    if (b.status === 'PENDING_PAYMENT' && b.expiresAt <= new Date()) {
      await transaction(expire)
      b = await own(q, r)
    }
    return {
      ...bookingView(b),
      paymentOptions: b.qr_checkout
        ? [
            { method: 'BIDV', label: 'BIDV – VietQR', provider: 'manual-qr' },
            { method: 'MOMO', label: 'MoMo', provider: 'manual-qr' },
          ]
        : optionsFor(JSON.parse(b.policy_snapshot)),
      history: await q(queriesSQL.history, p),
      payments: await q(queriesSQL.payments, p),
      refunds: await q(queriesSQL.refunds, p),
      services: await q(queriesSQL.services, p),
      review: (await q(queriesSQL.bookingReview, p))[0] || null,
    }
  })
}
