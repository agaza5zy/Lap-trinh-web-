import { randomInt } from 'node:crypto'
import { z } from 'zod'
import { env } from '../config.js'
import { send } from '../providers/mail.js'
import { transaction, q } from '../repositories/sql.js'
import * as sql from '../repositories/arrival.js'
import * as staffSql from '../repositories/staff.js'
import { own, expire, free, lock, transition } from './inventory.js'
import { audit, check, day, desk, endpoint, equal, id, mac, name, random, reason } from './core.js'

export const canonicalName = (value) =>
  value.normalize('NFC').trim().replace(/\s+/gu, ' ').toLocaleLowerCase('vi')
export const arrivalDigest = (booking, nonce, code) =>
  mac('arrival:' + booking + ':' + nonce + ':' + code, env.OTP_HMAC_KEY)
export function assertArrival(b, today = day()) {
  check(
    b.status === 'CONFIRMED' && b.checkIn <= today && today < b.checkOut,
    409,
    'INVALID_STATE',
    'Đơn chưa xác nhận hoặc ngoài kỳ lưu trú',
  )
  check(
    b.qr_checkout ? b.qr_status === 'RECEIVED' : b.paid >= b.total,
    409,
    'PAYMENT_REQUIRED',
    'Đơn chưa được đối soát',
  )
}
async function booking(run, r) {
  await expire(run)
  const b = await own(run, r)
  await lock(run, b.roomTypeId)
  assertArrival(b)
  return b
}
async function destination(run, b) {
  const [owner] = await run(sql.ownerEmail, { uid: b.user_id })
  const saved = b.arrival_email || b.guest_email
  check(
    owner && saved && owner.email.toLowerCase() === saved.toLowerCase(),
    409,
    'ARRIVAL_EMAIL',
    'Email xác minh của đơn không còn khớp. Liên hệ hỗ trợ; không được bỏ qua OTP.',
  )
  return owner.email
}
async function candidates(run, b) {
  const rooms = await free(run, { ...b, checkIn: day() }, b.id)
  const occupied = new Set((await run(sql.occupied)).map((x) => x.room_id))
  return rooms.filter(
    (x) => ['CLEAN', 'INSPECTED'].includes(x.housekeeping_status) && !occupied.has(x.id),
  )
}
export function arrival(api) {
  endpoint(api, 'get', '/bookings/:id/checkin-rooms', desk, null, async (r) =>
    transaction(async (run) => {
      const b = await booking(run, r)
      return { items: (await candidates(run, b)).map((x) => ({ id: x.id, roomNumber: x.room_number })) }
    }),
  )
  endpoint(api, 'post', '/bookings/:id/checkin-otp', desk, z.strictObject({}), async (r) => {
    check(env.EMAIL_PROVIDER === 'smtp', 503, 'EMAIL_DISABLED', 'Cần SMTP thật để xác minh nhận phòng')
    const code = String(randomInt(1000000)).padStart(6, '0')
    const result = await transaction(async (run) => {
      const b = await booking(run, r)
      const mail = await destination(run, b)
      const [rate] = await run(sql.rate, { bid: b.id })
      check(
        rate.n < 5 && (rate.elapsed === null || rate.elapsed >= 60),
        429,
        'RATE_LIMITED',
        'Chờ 60 giây; tối đa 5 lần gửi mỗi giờ cho một đơn',
      )
      const nonce = random()
      const [row] = await run(sql.issue, {
        bid: b.id,
        mail,
        nonce,
        digest: arrivalDigest(b.id, nonce, code),
        actor: r.user.id,
      })
      await audit(run, r, 'ARRIVAL_OTP_ISSUED', b.id)
      return { id: row.id, mail, code: b.code }
    })
    try {
      await send(
        result.mail,
        'Xác minh nhận phòng',
        'Mã đặt phòng ' +
          result.code +
          '\nOTP nhận phòng: ' +
          code +
          '\nHết hạn sau 5 phút. Chỉ cung cấp cho lễ tân khi bạn đồng ý nhận phòng. Đây là quy trình trải nghiệm, không cấp quyền lưu trú thật.',
      )
    } catch {
      await q(sql.invalidate, { id: result.id })
      check(false, 503, 'EMAIL_FAILED', 'Không gửi được email. Vui lòng thử lại sau.')
    }
    return { ok: true, expiresIn: 300 }
  })
  endpoint(
    api,
    'post',
    '/bookings/:id/checkin',
    desk,
    z.strictObject({
      bookingCode: z.string().trim().min(1).max(16),
      roomId: id,
      otp: z.string().regex(/^\d{6}$/),
      guests: z
        .array(z.strictObject({ name, verified: z.literal(true) }))
        .min(1)
        .max(20),
      reason: reason.optional(),
    }),
    async (r, d) => {
      const result = await transaction(async (run) => {
        const b = await booking(run, r)
        const mail = await destination(run, b)
        check(
          d.bookingCode.toUpperCase() === b.code &&
            d.guests.length === b.guest_count &&
            canonicalName(d.guests[0].name) === canonicalName(b.guest_name),
          422,
          'IDENTITY_MISMATCH',
          'Mã đơn, tên người lưu trú chính hoặc số khách không khớp',
        )
        const p = JSON.parse(b.policy_snapshot)
        check(
          day() > b.checkIn ||
            (new Date().getUTCHours() + 7) % 24 >= p.checkIn ||
            (p.allowEarly !== false && d.reason),
          422,
          'EARLY',
          'Chưa đến giờ nhận phòng; cần lý do nhận sớm',
        )
        const room = (await candidates(run, b)).find((x) => x.id === d.roomId)
        check(room, 409, 'ROOM_NOT_READY', 'Phòng chưa sẵn sàng hoặc đã có đơn khác trong kỳ lưu trú')
        const [challenge] = await run(sql.active, { bid: b.id })
        if (!challenge) return false
        const ok =
          challenge.destination.toLowerCase() === mail.toLowerCase() &&
          equal(arrivalDigest(b.id, challenge.nonce, d.otp), challenge.otp_hmac)
        await run(sql.attempt, { id: challenge.id, ok: +ok })
        if (!ok) {
          await audit(run, r, 'ARRIVAL_OTP_DENIED', b.id, 'DENIED')
          return false
        }
        if (room.id !== b.roomId)
          await run(staffSql.moveRoom, {
            room: room.id,
            item: b.itemId,
            a: day(),
            bid: b.id,
            status: b.status,
            actor: r.user.id,
            why: 'Phân phòng khi nhận phòng',
          })
        for (const guest of d.guests)
          await run(staffSql.recordGuest, { item: b.itemId, name: guest.name, actor: r.user.id })
        await transition(run, b, 'CHECKED_IN', r, 'Đối chiếu danh tính và OTP nhận phòng thành công')
        await audit(run, r, 'ARRIVAL_VERIFIED', b.id)
        return true
      })
      check(result, 400, 'OTP_INVALID', 'Mã sai, đã dùng hoặc hết hạn')
      return { ok: true }
    },
  )
}
