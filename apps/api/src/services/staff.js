import * as queriesSQL from '../repositories/staff.js'
import { checkShift, shiftCondition } from '../repositories/operations.js'
import { z } from 'zod'
import { q, transaction } from '../repositories/sql.js'
import {
  check,
  day,
  endpoint,
  desk,
  name,
  reason,
  money,
  id,
  random,
  hash,
  audit,
  list,
} from './core.js'
import { own, key, expire, transition, free, summary, paging, lock } from './inventory.js'
export const hk = ['HOUSEKEEPING', 'ADMIN']
export const roomSQL = queriesSQL.roomMap
export async function dirty(run, room) {
  await run(queriesSQL.markDirty, { room })
}
export async function cash(run, r, b, d) {
  check(false, 410, 'QR_ONLY', 'Thu tiền mô phỏng đã ngừng')
  const token = key(r)
  const [old] = await run(queriesSQL.paymentByToken, {
    bid: b.id,
    token,
  })
  if (old) {
    check(old.method === d.method && Number(old.amount) === d.amount)
    return { id: old.id }
  }
  check(
    ['CONFIRMED', 'CHECKED_IN'].includes(b.status) && d.amount > 0 && d.amount <= b.total - b.paid,
    422,
    'BALANCE_DUE',
    'Số tiền không hợp lệ',
  )
  check(
    (await run(queriesSQL.activeShift, { uid: r.user.id })).length,
    422,
    'SHIFT_REQUIRED',
    'Vui lòng mở ca trước khi thu tiền',
  )
  const [p] = await run(queriesSQL.cashPayment, {
    bid: b.id,
    method: d.method,
    amount: d.amount,
    ref: random(),
    token,
    actor: r.user.id,
  })
  await run(queriesSQL.recordCash, {
    actor: r.user.id,
    payment: p.id,
    amount: d.amount,
    method: d.method,
  })
  await audit(run, r, 'CASH', p.id)
  return p
}
export function staff(api) {
  const command = (path, schema, fn) =>
    endpoint(api, 'post', '/bookings/:id/' + path, desk, z.strictObject(schema), (r, d) =>
      transaction(async (run) => {
        await expire(run)
        const b = await own(run, r)
        check(!b.qr_checkout, 409, 'QR_ONLY', 'Đơn kiểm thử QR không có nghiệp vụ lưu trú thật')
        await lock(run, b.roomTypeId)
        if (path === 'services') {
          const actor = r.user.id,
            token = key(r),
            digest = hash(JSON.stringify([path, b.id, d]))
          const [old] = await run(queriesSQL.serviceReceipt, { actor, token })
          if (old) {
            check(old.action_hash === digest, 409, 'DUPLICATE', 'Mã yêu cầu đã dùng cho dịch vụ khác')
            return { ok: true }
          }
          await run(queriesSQL.rememberService, { actor, token, digest })
        }
        await audit(run, r, path, b.id)
        return fn(run, r, b, d)
      }),
    )
  endpoint(
    api,
    'get',
    '/staff/dashboard',
    desk,
    z.object({ date: z.iso.date().optional(), shift: id.optional() }),
    async (r, d) => {
      const date = d.date || day()
      check(await checkShift(q, r.user.id, d.shift), 403, 'FORBIDDEN', 'Chỉ xem được ca của mình')
      return {
        date,
        bookings: await q(
          summary + queriesSQL.dashboardFilter + shiftCondition + ' order by b.id desc',
          { date, shift: d.shift || 0 },
        ),
        dirty: (await q(queriesSQL.countDirty))[0].n,
      }
    },
  )
  for (const [path, roles] of [
    ['/staff/room-map', desk],
    ['/housekeeping/tasks', hk],
  ])
    endpoint(
      api,
      'get',
      path,
      roles,
      z.object({ ...paging, floor: id.optional(), date: z.iso.date().optional() }),
      async (r, d) =>
        list(
          await q(roomSQL + queriesSQL.floorFilter, {
            today: d.date || day(),
            floor: d.floor || 0,
          }),
          d.page,
          d.pageSize,
        ),
    )
  endpoint(api, 'get', '/services', null, null, async () => list(await q(queriesSQL.services)))
  command('cash-payments', { amount: money, method: z.enum(['CASH', 'CASH_BANK_DEMO']) }, cash)
  command(
    'checkin',
    {
      guests: z
        .array(z.strictObject({ name, verified: z.literal(true) }))
        .min(1)
        .max(20),
      reason: reason.optional(),
    },
    async (run, r, b, d) => {
      check(
        b.status === 'CONFIRMED' && b.checkIn === day() && d.guests.length === b.guest_count,
        409,
        'INVALID_STATE',
        'Kiểm tra ngày nhận và số khách',
      )
      const p = JSON.parse(b.policy_snapshot)
      check(
        (new Date().getUTCHours() + 7) % 24 >= p.checkIn || (p.allowEarly !== false && d.reason),
        422,
        'EARLY',
        'Kiểm tra chính sách và lý do nhận sớm',
      )
      check(
        ['CLEAN', 'INSPECTED'].includes(b.cleaning) &&
          !(await run(queriesSQL.occupiedRoom, { room: b.roomId })).length,
        422,
        'ROOM_NOT_READY',
        'Phòng chưa sẵn sàng',
      )
      check(b.source === 'STAFF' || b.paid >= b.total)
      for (const guest of d.guests)
        await run(queriesSQL.recordGuest, {
          item: b.itemId,
          name: guest.name,
          actor: r.user.id,
        })
      await transition(run, b, 'CHECKED_IN', r, d.reason)
    },
  )
  command(
    'services',
    { serviceId: id, quantity: z.number().int().min(1).max(100) },
    async (run, r, b, d) => {
      check(b.status === 'CHECKED_IN')
      const [s] = await run(queriesSQL.servicePrice, {
        id: d.serviceId,
      })
      check(s)
      await run(queriesSQL.addService, {
        bid: b.id,
        sid: d.serviceId,
        qty: d.quantity,
        price: Number(s.price),
        actor: r.user.id,
      })
    },
  )
  command('checkout', { reason: reason.optional() }, async (run, r, b, d) => {
    check(b.status === 'CHECKED_IN')
    check(b.total === b.paid, 422, 'BALANCE_DUE', 'Cần thanh toán đủ công nợ')
    check(
      day() < b.checkOut ||
        (day() === b.checkOut &&
          (new Date().getUTCHours() + 7) % 24 <= JSON.parse(b.policy_snapshot).checkOut) ||
        (JSON.parse(b.policy_snapshot).allowLate !== false && d.reason),
      422,
      'LATE',
      'Kiểm tra chính sách và lý do trả muộn',
    )
    await run(queriesSQL.closeStay, { item: b.itemId })
    await transition(run, b, 'COMPLETED', r, d.reason)
    await dirty(run, b.roomId)
    return { charges: b.total, paid: b.paid, balance: 0 }
  })
  command('assign-room', { roomId: id, reason }, async (run, r, b, d) => {
    check(['CONFIRMED', 'CHECKED_IN'].includes(b.status) && d.roomId !== b.roomId)
    const a = b.checkIn < day() ? day() : b.checkIn
    check(a < b.checkOut)
    const room = (await free(run, { ...b, checkIn: a })).find((x) => x.id === d.roomId)
    check(
      room && ['CLEAN', 'INSPECTED'].includes(room.housekeeping_status),
      409,
      'NO_AVAILABILITY',
      'Không thể cấp phòng này',
    )
    if (b.status === 'CHECKED_IN') await dirty(run, b.roomId)
    await run(queriesSQL.moveRoom, {
      room: d.roomId,
      item: b.itemId,
      a,
      bid: b.id,
      status: b.status,
      actor: r.user.id,
      why: d.reason,
    })
  })
  endpoint(
    api,
    'patch',
    '/housekeeping/tasks/:id',
    hk,
    z.strictObject({
      status: z.enum(['CLEANING', 'CLEAN', 'INSPECTED', 'DAMAGE']),
      note: reason.optional(),
    }),
    async (r, d) =>
      transaction(async (run) => {
        const [room] = await run(roomSQL + queriesSQL.byRoom, { room: r.item, today: day() })
        check(room)
        const p = { room: r.item, actor: r.user.id, note: d.note, state: d.status }
        if (d.status === 'DAMAGE') {
          check(d.note)
          await run(queriesSQL.reportDamage, p)
        } else {
          check(
            !room.cleaner || room.cleaner === r.user.id || r.user.role === 'ADMIN',
            403,
            'ASSIGNED',
            'Nhiệm vụ đã có người nhận',
          )
          check(
            room.occupancy !== 'OCCUPIED' &&
              { DIRTY: 'CLEANING', CLEANING: 'CLEAN', CLEAN: 'INSPECTED' }[room.housekeeping_status] ===
                d.status,
          )
          await run(queriesSQL.updateCleaning, p)
        }
        await audit(run, r, d.status, r.item)
      }),
  )
  endpoint(api, 'get', '/me/shifts/:id/movements', desk, null, async (r) => {
    check(await checkShift(q, r.user.id, r.item), 403, 'FORBIDDEN', 'Không có quyền xem sổ ca')
    return list(await q(queriesSQL.ledger, { sid: r.item }))
  })
  endpoint(api, 'get', '/me/shifts', [...desk, 'HOUSEKEEPING'], null, async (r) =>
    list(await q(queriesSQL.myShifts, { uid: r.user.id })),
  )
}
