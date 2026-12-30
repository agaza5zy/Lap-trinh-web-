import * as queriesSQL from '../repositories/finance.js'
import { z } from 'zod'
import QRCode from 'qrcode'
import { q, transaction } from '../repositories/sql.js'
import { env } from '../config.js'
import { check, day, endpoint, sales, desk, mac, equal, random, reason, money, audit } from './core.js'
import { eligible, expire, free, key, lock, notify, own, summary, transition } from './inventory.js'
export const sign = (event) => mac(JSON.stringify(event), env.MOCK_WEBHOOK_SECRET)
export const eventFor = (p, scenario) => ({
  event: random(),
  provider: 'mock',
  ref: p.provider_ref,
  amount: Number(p.amount),
  currency: 'VND',
  time: Date.now(),
  scenario,
})
export async function requestRefund(run, r, payment, amount, why, token) {
  const [old] = await run(queriesSQL.refundByToken, { token })
  if (old) {
    check(old.payment_id === payment && Number(old.amount) === amount && old.reason === why)
    return old.id
  }
  const [p] = await run(queriesSQL.refundableAmount, { payment })
  check(amount > 0 && p && amount <= p.remaining, 409, 'REFUND_LIMIT', 'Vượt hạn mức hoàn')
  const [row] = await run(queriesSQL.insertRefund, { payment, amount, why, actor: r.user?.id, token })
  await audit(run, r, 'REFUND_REQUEST', row.id)
  return row.id
}
export async function refundBooking(run, r, b, amount, why) {
  const ids = []
  for (const p of await run(queriesSQL.paidAmounts, { id: b.id })) {
    const part = Math.min(p.remaining, amount)
    if (part > 0) {
      ids.push(await requestRefund(run, r, p.id, part, why, random()))
      amount -= part
    }
  }
  check(!amount)
  return ids
}
export function verifyEvent(event, signature) {
  check(
    equal(sign(event), signature) &&
      event.provider === 'mock' &&
      event.currency === 'VND' &&
      Math.abs(Date.now() - event.time) <= 300000 &&
      ['SUCCESS', 'FAILURE', 'CANCEL'].includes(event.scenario),
    403,
    'BAD_EVENT',
    'Sự kiện không hợp lệ',
  )
}
export async function settle(event, signature, r = {}) {
  verifyEvent(event, signature)
  return transaction(async (run) => {
    const [link] = await run(queriesSQL.typeByReference, { ref: event.ref })
    check(link)
    await lock(run, link.room_type_id)
    await expire(run)
    const [p] = await run(queriesSQL.paymentByReference, {
      ref: event.ref,
    })
    check(p && Number(p.amount) === event.amount)
    const [b] = await run(summary + queriesSQL.byBooking, { id: p.booking_id })
    const [old] = await run(queriesSQL.eventByKey, {
      key: event.event,
    })
    if (old) {
      check(old.payment_id === p.id && old.payload === JSON.stringify(event))
      return
    }
    if (p.status === 'SUCCEEDED') return
    check(
      p.status === 'PENDING' ||
        (event.scenario === 'SUCCESS' && ['EXPIRED', 'FAILED'].includes(p.status)),
    )
    if (r.user)
      check(
        p.status === 'PENDING' &&
          b.status === 'PENDING_PAYMENT' &&
          (r.user.id === b.user_id || desk.includes(r.user.role)),
      )
    const success = event.scenario === 'SUCCESS'
    await run(queriesSQL.settlePayment, {
      key: event.event,
      id: p.id,
      payload: JSON.stringify(event),
      status: success ? 'SUCCEEDED' : 'FAILED',
      why: success ? null : event.scenario === 'CANCEL' ? 'CANCELLED_BY_TESTER' : 'DECLINED',
    })
    await audit(run, r, 'PAYMENT_' + event.scenario, p.id)
    if (!success) return
    let confirm = b.status === 'PENDING_PAYMENT' && Number(b.total) === event.amount
    if (b.status === 'EXPIRED' && b.checkIn >= day()) {
      const [room] = await free(run, b)
      const voucherOk =
        !b.voucher || (await run(queriesSQL.voucherAvailable, { code: b.voucher })).length
      if (room && voucherOk && Number(b.total) === event.amount) {
        await run(queriesSQL.reinstateStay, { room: room.id, item: b.itemId })
        confirm = true
      }
    }
    if (confirm) {
      await transition(run, b, 'CONFIRMED', r)
      await run(queriesSQL.expireOtherPayments, {
        id: b.id,
      })
    } else await requestRefund(run, r, p.id, event.amount, 'Tiền muộn hoặc thu dư', 'late-' + p.id)
    if (b.guest_email) await notify(run, b, confirm ? 'PAID' : 'REFUND_REQUEST', p.id)
  })
}
export function cancelPrice(b, hotel = false, now = Date.now()) {
  const policy = JSON.parse(b.policy_snapshot)
  const deadline = new Date(Date.parse(b.checkIn) + (policy.checkIn - 7) * 3600000)
  const hours = (deadline - now) / 3600000
  const percent = hotel || hours >= policy.full ? 100 : hours >= policy.half ? 50 : 0
  return { percent, refundAmount: Math.floor((Number(b.paid) * percent) / 100), deadline }
}
async function payment(run, r) {
  const [p] = await run(queriesSQL.byPayment, { id: r.item })
  check(p, 404, 'NOT_FOUND', 'Không tìm thấy giao dịch')
  const b = await own(run, r, p.booking_id)
  return { p, b }
}
const view = (p) => ({
  id: p.id,
  paymentId: p.id,
  status: p.status,
  amount: Number(p.amount),
  currency: p.currency,
  method: p.method,
  provider: p.provider,
  reference: p.provider_ref,
  isSimulated: true,
  expiresAt: p.expires_at,
  paidAt: p.paid_at,
  payUrl: '/payment/result?id=' + p.id,
})
async function result(r) {
  let { p, b } = await payment(q, r)
  if (p.status === 'PENDING' && p.expires_at <= new Date()) {
    await transaction(expire)
    ;({ p, b } = await payment(q, r))
  }
  return {
    ...view(p),
    bookingStatus: b.status,
    bookingId: b.id,
    code: b.code,
    qr: ['BANK_QR', 'MOMO', 'VNPAY'].includes(p.method)
      ? await QRCode.toDataURL('VNHotel-DEMO:' + p.method + ':' + p.provider_ref)
      : null,
  }
}
export function finance(api) {
  endpoint(
    api,
    'post',
    '/bookings/:id/payments',
    sales,
    z.strictObject({ provider: z.literal('mock'), method: z.enum(['BANK_QR', 'MOMO', 'VNPAY']) }),
    async (r, d) => {
      eligible(r)
      const token = key(r)
      return transaction(async (run) => {
        await expire(run)
        const b = await own(run, r)
        const [old] = await run(queriesSQL.paymentByToken, { id: b.id, token })
        if (old) {
          check(old.method === d.method)
          return view(old)
        }
        check(b.status === 'PENDING_PAYMENT' && b.total > 0)
        check(
          JSON.parse(b.policy_snapshot)[d.method] !== false,
          422,
          'METHOD',
          'Kênh không áp dụng cho đơn này',
        )
        const [pending] = await run(queriesSQL.pendingPayment, {
          id: b.id,
        })
        check(!pending, 409, 'PENDING', 'Hãy xử lý giao dịch đang chờ')
        const [p] = await run(queriesSQL.createPayment, {
          id: b.id,
          actor: r.user.id,
          method: d.method,
          ref: random().slice(0, 24),
          token,
        })
        await audit(run, r, 'PAYMENT_CREATE', p.id)
        return view(p)
      })
    },
    201,
  )
  endpoint(api, 'get', '/payments/:id', sales, null, result)
  endpoint(
    api,
    'post',
    '/demo/payments/:id/action',
    sales,
    z.strictObject({ scenario: z.enum(['SUCCESS', 'FAILURE', 'CANCEL', 'PENDING']) }),
    async (r, d) => {
      eligible(r)
      const { p } = await payment(q, r)
      if (p.status === 'EXPIRED' || (p.status === 'PENDING' && p.expires_at <= new Date())) {
        await transaction(expire)
        check(false, 409, 'EXPIRED', 'Đã hết thời gian giữ phòng')
      }
      check(p.provider === 'mock')
      if (p.status === 'PENDING' && d.scenario !== 'PENDING') {
        const event = eventFor(p, d.scenario)
        await settle(event, sign(event), r)
      }
      return result(r)
    },
  )
  for (const preview of [true, false])
    endpoint(
      api,
      'post',
      '/bookings/:id/' + (preview ? 'cancel-preview' : 'cancel'),
      sales,
      z.strictObject({ hotel: z.boolean().default(false), ...(preview ? {} : { reason }) }),
      async (r, d) =>
        transaction(async (run) => {
          await expire(run)
          const b = await own(run, r)
          check(['PENDING_PAYMENT', 'CONFIRMED'].includes(b.status))
          check(!d.hotel || desk.includes(r.user.role), 403, 'FORBIDDEN', 'Không đủ quyền')
          const quote = cancelPrice(b, d.hotel)
          if (preview) return quote
          await transition(run, b, 'CANCELLED', r, d.reason)
          await expire(run)
          const ids = await refundBooking(run, r, b, quote.refundAmount, d.reason)
          return { ...quote, status: b.status, refundId: ids[0] }
        }),
    )
  endpoint(
    api,
    'post',
    '/payments/:id/refunds',
    desk,
    z.strictObject({ amount: money, reason }),
    async (r, d) => ({
      id: await transaction((run) => requestRefund(run, r, r.item, d.amount, d.reason, key(r))),
    }),
  )
  for (const approve of [true, false])
    endpoint(
      api,
      'post',
      '/refunds/:id/' + (approve ? 'approve' : 'reject'),
      ['ADMIN'],
      z.strictObject({ reason }),
      async (r, d) =>
        transaction(async (run) => {
          const [f] = await run(queriesSQL.pendingRefund, { id: r.item })
          check(f)
          await run(queriesSQL.decideRefund, {
            id: f.id,
            status: approve ? 'SUCCEEDED' : 'REJECTED',
            ref: approve ? random() : null,
            actor: r.user.id,
            why: d.reason,
          })
          await audit(run, r, approve ? 'REFUND_APPROVED' : 'REFUND_REJECTED', f.id)
          const b = await own(run, r, f.booking_id)
          if (b.guest_email) await notify(run, b, approve ? 'REFUNDED' : 'REFUND_REJECTED', f.id)
          return { status: approve ? 'SUCCEEDED' : 'REJECTED' }
        }),
    )
}
