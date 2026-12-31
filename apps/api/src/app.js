import * as queriesSQL from './repositories/app.js'
import { experience } from './services/experience.js'
import { security } from './services/security.js'
import { media } from './services/media.js'
import { extras } from './services/extras.js'
import { admin } from './services/admin.js'
import { arrival } from './services/arrival.js'
import { staff } from './services/staff.js'
import { finance } from './services/finance.js'
import { inventory } from './services/inventory.js'
import express from 'express'
import cookieParser from 'cookie-parser'
import helmet from 'helmet'
import cors from 'cors'
import { rateLimit } from 'express-rate-limit'
import pino from 'pino'
import { ZodError } from 'zod'
import { env } from './config.js'
import { q } from './repositories/sql.js'
import { sqlErrorInfo } from './repositories/sql-pool.js'
import { identify, check, cookie, mac, random, equal, audit } from './services/core.js'
import { auth } from './services/auth.js'
export const app = express(),
  api = express.Router()
const log = pino({ level: env.VITEST || env.E2E ? 'silent' : 'info' })
if (env.demo) app.set('trust proxy', Number(env.TRUST_PROXY_HOPS || 1))
app.use(helmet(), cors({ origin: env.FRONTEND_ORIGIN, credentials: true }), cookieParser())
app.use('/api/v1', api)
api.use((r, res, next) => {
  r.cid = crypto.randomUUID()
  res.set({ 'X-Request-Id': r.cid, 'Cache-Control': 'no-store' })
  res.on('finish', () => log.info({ requestId: r.cid, status: res.statusCode, route: r.route?.path }))
  next()
})
api.get('/health/live', (_r, res) => res.json({ ok: true }))
api.get('/health/ready', async (_r, res) => {
  try {
    await q(queriesSQL.ready)
    res.json({ ok: true })
  } catch (error) {
    log.warn(sqlErrorInfo(error), 'database readiness failed')
    res.sendStatus(503)
  }
})
api.use(
  rateLimit({
    limit: 100,
    windowMs: 60000,
    handler: () => check(false, 429, 'RATE_LIMITED', 'Vui lòng thử lại sau'),
  }),
)
api.use(
  [
    '/auth/register',
    '/auth/forgot',
    '/auth/resend',
    '/auth/reauth',
    '/auth/verify-otp',
    '/auth/verify-email',
    '/me/email',
    '/me/link-google',
  ],
  rateLimit({
    limit: 25,
    windowMs: 600000,
    handler: () => check(false, 429, 'RATE_LIMITED', 'Quá nhiều yêu cầu xác minh'),
  }),
)
api.get('/auth/csrf', (r, res) => {
  const t = r.cookies.csrf || random()
  cookie(res, 'csrf', t)
  res.json({ token: mac(t) })
})
api.use(express.json({ limit: '48kb' }), identify, (r, res, next) => {
  if (!['GET', 'HEAD'].includes(r.method))
    check(
      (!r.headers.origin || r.headers.origin === env.FRONTEND_ORIGIN) &&
        r.cookies.csrf &&
        equal(mac(r.cookies.csrf), r.get('X-CSRF-Token')),
      403,
      'CSRF',
      'Phiên không hợp lệ, vui lòng tải lại',
    )
  next()
})
auth(api)
security(api)
inventory(api)
finance(api)
staff(api)
arrival(api)
admin(api)
extras(api)
media(api)
experience(api)
api.use(() => check(false, 404, 'NOT_FOUND', 'Không tìm thấy'))
app.use((err, r, res, _next) => {
  const bad = err instanceof ZodError
  const duplicate = [2601, 2627].includes(err.number) || /duplicate key/i.test(err.message)
  const status = bad ? 400 : duplicate || err.message.includes('LOCK_TIMEOUT') ? 409 : err.status || 500
  if (status >= 500 && env.VITEST) console.error(err.message)
  if (status >= 500 && !env.VITEST) log.error({ requestId: r.cid, status }, 'request failed')
  if (r.user && r.method !== 'GET')
    audit(q, r, r.route?.path?.slice(0, 60) || 'request', r.item, 'DENIED').catch(() => {})
  res.status(status).json({
    error: {
      code: bad ? 'VALIDATION_ERROR' : duplicate ? 'DUPLICATE' : (err.status && err.code) || 'ERROR',
      message: bad
        ? 'Kiểm tra thông tin đã nhập'
        : duplicate
          ? 'Dữ liệu đã tồn tại'
          : err.status && err.code
            ? err.message
            : 'Không thể xử lý yêu cầu',
      fields: bad ? err.issues.map((i) => i.path.join('.')) : [],
      requestId: r.cid,
    },
  })
})
