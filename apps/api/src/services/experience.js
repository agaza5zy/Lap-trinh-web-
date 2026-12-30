import express from 'express'
import sharp from 'sharp'
import { rateLimit } from 'express-rate-limit'
import { z } from 'zod'
import { q, transaction } from '../repositories/sql.js'
import * as sql from '../repositories/experience.js'
import { audit, check, endpoint, hash, id, random } from './core.js'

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
  check(row, 404, 'NOT_FOUND', 'KhÃ´ng tÃ¬m tháº¥y lÆ°á»£t tráº£i nghiá»‡m')
  return row
}
export function experience(api) {
  endpoint(api, 'get', '/experience/config', null, null, async () => {
    // Missing migration must not break the rest of the site.
    const s = await state().catch(() => null)
    return { enabled: Boolean(s?.enabled), amount: 5000 }
  })
  api.use(
    '/experience/create',
    rateLimit({
      limit: 10,
      windowMs: 600000,
      handler: () => check(false, 429, 'RATE_LIMITED', 'Vui lÃ²ng thá»­ láº¡i sau'),
    }),
  )
  endpoint(
    api,
    'post',
    '/experience/create',
    null,
    z.strictObject({
      method,
      token,
      consent: z.literal(true),
      bookingId: id.optional(),
    }),
    async (r, d) =>
      transaction(async (run) => {
        const s = await state(run)
        check(s?.enabled && s.bidv && s.momo, 409, 'DISABLED', 'Tráº£i nghiá»‡m chuyá»ƒn khoáº£n chÆ°a Ä‘Æ°á»£c báº­t')
        const [old] = await run(sql.byToken, { hash: hash(d.token) })
        if (old) {
          check(old.method === d.method && (old.booking_id ?? null) === (d.bookingId ?? null))
          return old
        }
        if (d.bookingId) {
          check(r.user, 401, 'UNAUTHENTICATED', 'Vui lÃ²ng Ä‘Äƒng nháº­p')
          const [b] = await run(sql.booking, { id: d.bookingId })
          check(
            b && (r.user.role === 'ADMIN' || b.user_id === r.user.id),
            403,
            'FORBIDDEN',
            'KhÃ´ng cÃ³ quyá»n truy cáº­p Ä‘Æ¡n',
          )
        }
        await run(sql.insert, {
          code: 'VNH' + random().slice(0, 14).toUpperCase(),
          hash: hash(d.token),
          method: d.method,
          booking: d.bookingId ?? null,
        })
        return getRecord(run, d.token)
      }),
    201,
  )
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
  api.get('/experience/qr/:method', async (r, res) => {
    const m = method.parse(r.params.method)
    check((await state())?.enabled, 404, 'NOT_FOUND', 'Tráº£i nghiá»‡m chÆ°a Ä‘Æ°á»£c báº­t')
    const [image] = await q(sql.image[m])
    check(image?.image, 404, 'NOT_FOUND', 'ChÆ°a cÃ³ QR')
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
        check(!d.enabled || (s.bidv && s.momo), 409, 'NO_QR', 'Cáº§n táº£i Ä‘á»§ hai QR')
        await run(sql.toggle, { enabled: Number(d.enabled) })
        await audit(run, r, d.enabled ? 'EXPERIENCE_ENABLE' : 'EXPERIENCE_DISABLE', 'experience')
        return state(run)
      }),
  )
  api.post(
    '/admin/experience/qr/:method',
    (r, _res, next) => {
      check(r.user?.role === 'ADMIN', 403, 'FORBIDDEN', 'Chá»‰ Admin Ä‘Æ°á»£c táº£i áº£nh QR')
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
        'Chá»n áº£nh PNG, JPG hoáº·c WebP nhá» hÆ¡n 2 MB',
      )
      try {
        const img = sharp(r.body, { limitInputPixels: 12000000, failOn: 'error' })
        const meta = await img.metadata()
        if ('image/' + meta.format !== mime || meta.pages > 1) throw Error()
        await img.stats()
      } catch {
        check(false, 400, 'INVALID_IMAGE', 'áº¢nh khÃ´ng há»£p lá»‡')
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
        check(row, 404, 'NOT_FOUND', 'KhÃ´ng tÃ¬m tháº¥y lÆ°á»£t tráº£i nghiá»‡m')
        const allowed =
          d.action === 'receive'
            ? ['CREATED', 'REPORTED']
            : d.action === 'refund'
              ? ['RECEIVED']
              : ['CREATED', 'REPORTED']
        check(allowed.includes(row.status), 409, 'INVALID_STATE', 'Giao dá»‹ch Ä‘Ã£ xá»­ lÃ½ hoáº·c khÃ´ng há»£p lá»‡')
        await run(sql.transitions[d.action], {
          id: r.item,
          actor: r.user.id,
          ref: d.reference ?? null,
          reason: d.reason ?? null,
        })
        await audit(run, r, 'EXPERIENCE_' + d.action.toUpperCase(), r.item)
        return (await run(sql.byId, { id: r.item }))[0]
      }),
  )
}
