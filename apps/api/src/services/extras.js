import * as queriesSQL from '../repositories/extras.js'
import { supplyQuery } from '../repositories/operations.js'
import { fresh } from './security.js'
async function assign(run, r, d) {
  check(d.start_date >= day() && d.end_date > d.start_date)
  const [room] = await run(queriesSQL.staffRoom, d)
  check(room)
  const rows = await run(queriesSQL.assignmentConflicts, d)
  check(
    !rows.some((x) => x.staff_id === d.staff_id) &&
      [d.start_date, ...rows.map((x) => x.a).filter((a) => a >= d.start_date)].every(
        (a) => rows.filter((x) => x.a <= a && x.b > a).length < room.capacity,
      ),
    409,
    'CAPACITY',
    'Trùng lịch hoặc phòng đã đầy',
  )
  const [row] = await run(queriesSQL.assignRoom, d)
  await audit(run, r, 'ASSIGN', row.id)
  return row
}
import { z } from 'zod'
import writeExcelFile from 'write-excel-file/node'
import { q, transaction } from '../repositories/sql.js'
import {
  day,
  endpoint,
  check,
  id,
  desk,
  sales,
  reason,
  money,
  audit,
  list,
  random,
  hash,
} from './core.js'
import { own, quotes, free, lock, expire, key, allocate, notify } from './inventory.js'
import { eventFor, sign, refundBooking, verifyEvent } from './finance.js'
import { cash } from './staff.js'
const admin = ['ADMIN']
const date = z.iso.date()
const period = z.object({ from: date, to: date })
export async function report(d) {
  check(
    d.from <= d.to && Date.parse(d.to) - Date.parse(d.from) <= 365 * 86400000,
    400,
    'DATES',
    'Khoảng báo cáo tối đa 366 ngày',
  )
  const p = { a: d.from, b: day(1, Date.parse(d.to)) }
  const [kpi] = await q(queriesSQL.totals, p)
  const [supply] = await q(supplyQuery, p)
  const methods = await q(queriesSQL.byMethod, p)
  const channels = await q(queriesSQL.bySource, p)
  const shifts = await q(queriesSQL.shiftVariance, p)
  return {
    ...kpi,
    ...supply,
    net: kpi.gross - kpi.refunded,
    occupancy: (kpi.occupied * 100) / (supply.available || 1),
    cancellation: (kpi.cancelled * 100) / (kpi.bookings || 1),
    methods,
    channels,
    shifts,
    isSimulated: true,
  }
}
async function topup(run, r, b, amount, method) {
  check(method, 422, 'BALANCE_DUE', 'Chọn cách trả chênh lệch')
  if (method === 'CASH') {
    check(desk.includes(r.user.role), 403, 'FORBIDDEN', 'Chỉ thu tại quầy')
    await cash(run, r, { ...b, total: Number(b.total) + amount }, { method, amount })
    return
  }
  const ref = random(),
    token = key(r)
  const event = eventFor({ provider_ref: ref, amount }, 'SUCCESS')
  const signature = sign(event)
  verifyEvent(event, signature)
  check(event.ref === ref && event.amount === amount && event.scenario === 'SUCCESS')
  await run(queriesSQL.recordSupplement, {
    bid: b.id,
    method,
    amount,
    ref,
    token,
    uid: r.user.id,
    event: event.event,
    payload: JSON.stringify(event),
  })
}
async function change(run, r, d, preview) {
  await expire(run)
  const b = await own(run, r)
  check(false, 410, 'QR_ONLY', 'Đổi ngày có tính tiền mô phỏng đã ngừng')
  const receipt = { actor: r.user.id, token: preview ? null : key(r) },
    digest = hash(JSON.stringify([b.id, d]))
  if (!preview) {
    const [old] = await run(queriesSQL.commandReceipt, receipt)
    if (old) {
      check(old.digest === digest)
      return JSON.parse(old.result)
    }
  }
  check(
    b.status === 'CONFIRMED' ||
      (b.status === 'CHECKED_IN' &&
        desk.includes(r.user.role) &&
        d.checkIn === b.checkIn &&
        d.checkOut > b.checkOut),
  )
  await lock(run, b.roomTypeId)
  const params = {
    roomTypeId: b.roomTypeId,
    guests: b.guest_count,
    checkIn: d.checkIn,
    checkOut: d.checkOut,
    voucherCode: b.voucher,
  }
  const staying = b.status === 'CHECKED_IN'
  if (staying) {
    check(Date.parse(d.checkOut) - Date.parse(d.checkIn) <= 30 * 86400000)
    params.checkIn = b.checkOut
    params.voucherCode = null
  }
  const [v] = await quotes(run, params, b.id)
  const available = await free(run, params, b.id)
  const room = available.find((x) => x.id === b.roomId) || (staying ? null : available[0])
  check(v && room, 409, 'NO_AVAILABILITY', 'Không còn phòng trống')
  const total = staying ? Number(b.total) + v.total : v.total
  const diff = total - b.total
  const result = { total, difference: diff, oldTotal: b.total, nightly: v.nightly }
  if (preview) return result
  check(d.expectedTotal === total, 409, 'PRICE_CHANGED', 'Giá đã thay đổi')
  if (diff > 0 && d.method !== 'CASH')
    check(
      JSON.parse(b.policy_snapshot)[d.method] !== false,
      422,
      'METHOD',
      'Kênh không áp dụng cho đơn này',
    )
  if (diff > 0) await topup(run, r, b, diff, d.method)
  if (diff < 0 && b.paid > total) await refundBooking(run, r, b, b.paid - total, d.reason)
  const p = {
    bid: b.id,
    item: b.itemId,
    room: room.id,
    a: d.checkIn,
    b: d.checkOut,
    total,
    subtotal: staying ? Number(b.subtotal) + v.subtotal : v.subtotal,
    discount: staying ? Number(b.discount) + v.discount : v.discount,
    actor: r.user.id,
    why: d.reason,
    staying: +staying,
  }
  await run(queriesSQL.updateStay, p)
  await allocate(run, b.itemId, room.id, v.nightly)
  await audit(run, r, 'CHANGE', b.id)
  if (b.guest_email)
    await notify(run, { ...b, total, checkIn: d.checkIn, checkOut: d.checkOut }, 'CHANGE', random())
  await run(queriesSQL.saveReceipt, {
    ...receipt,
    digest,
    result: JSON.stringify(result),
  })
  return result
}
export function extras(api) {
  for (const preview of [true, false])
    endpoint(
      api,
      'post',
      '/bookings/:id/' + (preview ? 'change-preview' : 'change'),
      sales,
      z.strictObject({
        checkIn: date,
        checkOut: date,
        ...(preview
          ? {}
          : {
              expectedTotal: money,
              reason,
              method: z.enum(['CASH', 'MOMO', 'VNPAY', 'BANK_QR']).optional(),
            }),
      }),
      (r, d) => transaction((run) => change(run, r, d, preview)),
    )
  endpoint(
    api,
    'post',
    '/bookings/:id/reviews',
    ['CUSTOMER'],
    z.strictObject({ rating: id.max(5), comment: z.string().trim().max(500) }),
    (r, d) =>
      transaction(async (run) => {
        const b = await own(run, r)
        check(b.status === 'COMPLETED' && !(await run(queriesSQL.reviewByBooking, { id: b.id })).length)
        await run(queriesSQL.addReview, {
          bid: b.id,
          ...d,
        })
        await audit(run, r, 'REVIEW', b.id)
      }),
  )
  endpoint(api, 'get', '/rooms/:id/reviews', null, null, async (r) =>
    list(await q(queriesSQL.publishedReviews, { id: r.item })),
  )
  endpoint(api, 'get', '/admin/reports', admin, period, (r, d) => report(d))
  endpoint(api, 'get', '/admin/reports/export', admin, period, async (r, d, res) => {
    await fresh(q, r)
    const v = await report(d)
    const cells = [
      ['VNHotel · MÔ PHỎNG', d.from, d.to],
      ['Thu', v.gross],
      ['Hoàn', v.refunded],
      ['Ròng', v.net],
      ['Đơn', v.bookings],
      ['Công suất %', v.occupancy],
      ['Tỷ lệ hủy %', v.cancellation],
      ...v.methods.map((m) => [m.method, m.amount]),
      ...v.channels.map((c) => [c.source, c.count]),
      ['Nhân viên', 'Tiền đếm', 'Lệch'],
      ...v.shifts.map((s) => [s.staff_id, Number(s.counted), Number(s.variance)]),
    ]
    const data = await writeExcelFile(
      cells.map((row) =>
        row.map((x) =>
          typeof x === 'number'
            ? { type: Number, value: x }
            : { type: String, value: String(x).replace(/^[=+@-]/, "'$&") },
        ),
      ),
    ).toBuffer()
    await audit(q, r, 'EXPORT')
    res.attachment('VNHotel-demo.xlsx').send(data)
  })
  for (const action of ['open', 'close', 'movement'])
    endpoint(
      api,
      'post',
      '/shifts/' + action,
      [...desk, 'HOUSEKEEPING'],
      z.strictObject({
        amount: action === 'movement' ? z.number().int().min(-1e10).max(1e10) : money,
        note: reason,
      }),
      (r, d) =>
        transaction(async (run) => {
          const p = { uid: r.user.id, ...d }
          const [s] = await run(queriesSQL.activeShift, {
            uid: p.uid,
          })
          check(action === 'open' ? !s : s)
          if (action === 'open') await run(queriesSQL.openShift, p)
          else if (action === 'close') await run(queriesSQL.closeShift, { ...p, sid: s.id })
          else {
            check(desk.includes(r.user.role) && d.note !== 'CASH_BANK_DEMO')
            await run(queriesSQL.addMovement, {
              ...p,
              sid: s.id,
            })
          }
          await audit(run, r, 'SHIFT_' + action, s?.id)
        }),
    )
  endpoint(
    api,
    'post',
    '/admin/staff-room-assignments',
    admin,
    z.strictObject({ room_id: id, staff_id: id, start_date: date, end_date: date }),
    (r, d) =>
      transaction(async (run) => {
        return assign(run, r, d)
      }),
  )
  endpoint(
    api,
    'post',
    '/admin/staff-room-assignments/:id/transfer',
    admin,
    z.strictObject({ room_id: id, start_date: date, reason }),
    (r, d) =>
      transaction(async (run) => {
        const [old] = await run(queriesSQL.transferSource, { id: r.item })
        check(
          old &&
            old.room_id !== d.room_id &&
            old.a <= d.start_date &&
            old.b > d.start_date &&
            d.start_date >= day(),
          409,
          'TRANSFER',
          'Kiểm tra lại phòng và ngày chuyển',
        )
        if (old.a === d.start_date) await run(queriesSQL.endAssignment, { id: r.item })
        else await run(queriesSQL.shortenAssignment, { id: r.item, date: d.start_date })
        const next = await assign(run, r, {
          staff_id: old.staff_id,
          room_id: d.room_id,
          start_date: d.start_date,
          end_date: old.b,
        })
        await run(queriesSQL.recordTransfer, {
          old: r.item,
          next: next.id,
          actor: r.user.id,
          reason: d.reason,
        })
        await audit(run, r, 'TRANSFER', r.item)
        return next
      }),
  )
  endpoint(api, 'patch', '/admin/staff-room-assignments/:id', admin, z.strictObject({}), (r) =>
    transaction(async (run) => {
      check((await run(queriesSQL.releaseAssignment, { id: r.item })).length)
      await audit(run, r, 'RELEASE', r.item)
    }),
  )
}
