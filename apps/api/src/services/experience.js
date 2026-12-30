import express from 'express'
import sharp from 'sharp'
import { rateLimit } from 'express-rate-limit'
import { z } from 'zod'
import { q, transaction } from '../repositories/sql.js'
import * as sql from '../repositories/experience.js'
import { audit, check, endpoint, hash, random, sales } from './core.js'
import { eligible, expire, own, transition } from './inventory.js'

const method = z.enum(['BIDV', 'MOMO'])
const token = z.string().regex(/^[a-f0-9]{64}$/)
const reference = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9._/ -]{3,100}$/)
const admin = ['ADMIN']
const state = async (run = q) => (await run(sql.settings))[0]
const getRecord = async (run, key) => {
  const [row] = await run(sql.byToken, { hash: hash(key) })
  check(row && !row.is_booking_payment, 404, 'NOT_FOUND', 'Không tìm thấy lượt trải nghiệm')
  return row
}
export function experience(api) {
  endpoint(api, 'get', '/experience/config', null, null, async () => {
    // Missing migration must not break the rest of the site.
    const s = await state().catch(() => null)
    return { enabled: Boolean(s?.enabled), amount: 5000 }
  })
  endpoint(api, 'post', '/experience/create', null, null, () => {
    check(false, 410, 'QR_ONLY', 'Hãy mở đơn đặt phòng để thanh toán QR')
  })
  endpoint(api, 'post', '/experience/status', null, z.strictObject({ token }), async (_r, d) =>
    getRecord(q, d.token),
  )
  endpoint(api, 'post', '/experience/report', null, z.strictObject({ token }), async (_r, d) =>
    transaction(async (run) => {
      const row = await getRecord(run, d.token)
      if (row.status === 'CREATED') await run(sql.report, { id: row.id })
      return getRecord(run, d.token)
    }),
  )
  api.get('/experience/qr/:method', () => {
    check(false, 410, 'QR_ONLY', 'Hãy mở đơn đặt phòng để thanh toán QR')
  })
  // Only authenticated owners can start/report a new booking transfer.
  const activeHold = (b) =>
    b.status === 'PENDING_PAYMENT' && new Date(b.expiresAt).getTime() > Date.now()
  const readCheckout = async (run, r) => {
    const b = await own(run, r)
    check(b.qr_checkout, 409, 'LEGACY_ORDER', 'Đơn cũ không thể chuyển thành đơn thanh toán thật')
    const [row] = await run(sql.byBooking, { booking: b.id })
    const s = await state(run)
    const enabled = Boolean(s?.enabled && s.bidv && s.momo)
    return {
      b,
      row,
      view: {
        bookingId: b.id,
        bookingStatus: b.status,
        code: b.code,
        amount: 5000,
        enabled,
        expiresAt: b.expiresAt,
        transfer: row || null,
        canStart: enabled && activeHold(b) && !row,
        canShowQR: enabled && activeHold(b) && row?.status === 'CREATED',
      },
    }
  }
  endpoint(api, 'get', '/bookings/:id/qr-payment', sales, null, (r) =>
    transaction(async (run) => {
      await expire(run)
      return (await readCheckout(run, r)).view
    }),
  )
  api.use(
    '/bookings/:id/qr-payment',
    rateLimit({
      limit: 60,
      windowMs: 60000,
      handler: () => check(false, 429, 'RATE_LIMITED', 'Vui lòng thử lại sau'),
    }),
  )
  endpoint(
    api,
    'post',
    '/bookings/:id/qr-payment',
    ['CUSTOMER'],
    z.strictObject({
      method,
      consent: z.literal(true),
    }),
    (r, d) =>
      transaction(async (run) => {
        eligible(r)
        await expire(run)
        const { b, row, view } = await readCheckout(run, r)
        // A booking may have only one genuine 5,000 VND payment, even across devices.
        if (row) {
          check(row.method === d.method, 409, 'METHOD_LOCKED', 'Đơn đã có mã thanh toán')
          return view
        }
        check(view.canStart, 409, 'QR_UNAVAILABLE', 'QR đang tắt hoặc đơn hết hạn')
        await run(sql.insertBooking, {
          code: 'VNH' + random().slice(0, 14).toUpperCase(),
          hash: hash(random()),
          booking: b.id,
          method: d.method,
        })
        await audit(run, r, 'QR_PAYMENT_CREATE', b.id)
        return (await readCheckout(run, r)).view
      }),
    201,
  )
  endpoint(
    api,
    'post',
    '/bookings/:id/qr-report',
    ['CUSTOMER'],
    z.strictObject({ confirm: z.literal(true) }),
    (r) =>
      transaction(async (run) => {
        await expire(run)
        const { b, row } = await readCheckout(run, r)
        check(row, 404, 'NOT_FOUND', 'Chưa tạo mã thanh toán')
        if (row.status === 'CREATED') {
          await run(sql.report, { id: row.id })
          if (activeHold(b)) await run(sql.extendHold, { id: b.id })
          await audit(run, r, 'QR_PAYMENT_REPORTED', b.id)
        }
        // Late payment reports are accepted for reconciliation, but never reinstate expired bookings.
        return (await readCheckout(run, r)).view
      }),
  )
  endpoint(api, 'get', '/bookings/:id/qr-image', ['CUSTOMER'], null, async (r, _d, res) => {
    const { row, view } = await readCheckout(q, r)
    check(view.canShowQR, 404, 'QR_UNAVAILABLE', 'QR không còn khả dụng')
    const [image] = await q(sql.image[row.method])
    check(image?.image, 404, 'NOT_FOUND', 'Chưa có QR')
    res.type(image.mime).send(Buffer.from(image.image, 'base64'))
  })
  endpoint(api, 'get', '/admin/experience/config', admin, null, () => state())
  endpoint(
    api,
    'post',
    '/admin/experience/config',
    admin,
    z.strictObject({ enabled: z.boolean(), confirm: z.literal(true) }),
    async (r, d) =>
      transaction(async (run) => {
        const s = await state(run)
        check(!d.enabled || (s.bidv && s.momo), 409, 'NO_QR', 'Cần tải đủ hai QR')
        await run(sql.toggle, { enabled: Number(d.enabled) })
        await audit(run, r, d.enabled ? 'EXPERIENCE_ENABLE' : 'EXPERIENCE_DISABLE', 'experience')
        return state(run)
      }),
  )
  api.post(
    '/admin/experience/qr/:method',
    (r, _res, next) => {
      check(r.user?.role === 'ADMIN', 403, 'FORBIDDEN', 'Chỉ Admin được tải ảnh QR')
      next()
    },
    express.raw({ type: ['image/png', 'image/jpeg', 'image/webp'], limit: '2mb' }),
    async (r, res) => {
      const m = method.parse(r.params.method)
      const mime = r.get('content-type')
      check(
        Buffer.isBuffer(r.body) && r.body.length > 0,
        400,
        'INVALID_IMAGE',
        'Chọn ảnh PNG, JPG hoặc WebP nhỏ hơn 2 MB',
      )
      try {
        const img = sharp(r.body, { limitInputPixels: 12000000, failOn: 'error' })
        const meta = await img.metadata()
        if ('image/' + meta.format !== mime || meta.pages > 1) throw Error()
        await img.stats()
      } catch {
        check(false, 400, 'INVALID_IMAGE', 'Ảnh không hợp lệ')
      }
      await transaction(async (run) => {
        await run(sql.upload[m], { image: r.body.toString('base64'), mime })
        await audit(run, r, 'EXPERIENCE_QR_UPLOAD', m)
      })
      res.json({ ok: true })
    },
  )
  endpoint(
    api,
    'get',
    '/admin/experience/transfers',
    admin,
    z.strictObject({ page: z.coerce.number().int().min(1).max(10000).default(1) }),
    async (_r, d) => q(sql.list, { offset: (d.page - 1) * 50 }),
  )
  endpoint(
    api,
    'post',
    '/admin/experience/transfers/:id',
    admin,
    z.discriminatedUnion('action', [
      z.strictObject({
        action: z.literal('receive'),
        reference,
        amount: z.literal(5000),
        confirm: z.literal(true),
      }),
      z.strictObject({
        action: z.literal('refund'),
        reference,
        amount: z.literal(5000),
        confirm: z.literal(true),
      }),
      z.strictObject({
        action: z.literal('reject'),
        reason: z.string().trim().min(3).max(300),
        confirm: z.literal(true),
      }),
    ]),
    async (r, d) =>
      transaction(async (run) => {
        const [row] = await run(sql.byId, { id: r.item })
        check(row, 404, 'NOT_FOUND', 'Không tìm thấy lượt trải nghiệm')
        const allowed =
          d.action === 'receive'
            ? ['CREATED', 'REPORTED']
            : d.action === 'refund'
              ? ['RECEIVED']
              : ['CREATED', 'REPORTED']
        check(allowed.includes(row.status), 409, 'INVALID_STATE', 'Giao dịch đã xử lý hoặc không hợp lệ')
        let b
        if (row.is_booking_payment) {
          await expire(run)
          b = await own(run, r, row.booking_id)
          check(b.qr_checkout, 409, 'INVALID_STATE', 'Đơn và giao dịch không khớp')
          if (d.action === 'refund') {
            // Same reference cannot serve as both receipt and refund.
            const [details] = await run(sql.receiptById, { id: row.id })
            check(details?.receipt_ref !== d.reference, 409, 'DUPLICATE', 'Mã hoàn phải khác mã nhận')
          }
        }
        await run(sql.transitions[d.action], {
          id: r.item,
          actor: r.user.id,
          ref: d.reference ?? null,
          reason: d.reason ?? null,
        })
        if (b) {
          if (d.action === 'receive' && activeHold(b))
            await transition(
              run,
              b,
              'CONFIRMED',
              r,
              'Admin đối soát đủ 5.000 VND; không cung cấp lưu trú',
            )
          if (
            ['refund', 'reject'].includes(d.action) &&
            ['PENDING_PAYMENT', 'CONFIRMED'].includes(b.status)
          )
            await transition(run, b, 'CANCELLED', r, 'Admin xử lý giao dịch QR')
        }
        await audit(run, r, (b ? 'BOOKING_QR_' : 'EXPERIENCE_') + d.action.toUpperCase(), r.item)
        return (await run(sql.byId, { id: r.item }))[0]
      }),
  )
}
