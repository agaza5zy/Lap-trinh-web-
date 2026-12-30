import * as queriesSQL from '../repositories/core.js'
import { z } from 'zod'
import crypto from 'node:crypto'
import { env } from '../config.js'
import { q } from '../repositories/sql.js'
export const random = () => crypto.randomBytes(32).toString('hex')
export const hash = (x) => crypto.createHash('sha256').update(x).digest('hex')
export const mac = (x, key = env.SESSION_SECRET) =>
  crypto.createHmac('sha256', key).update(x).digest('hex')
export const equal = (a, b) =>
  typeof b === 'string' &&
  Buffer.byteLength(a) === Buffer.byteLength(b) &&
  crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b))
export const day = (n = 0, time = Date.now()) =>
  new Date(+time + 25200000 + 86400000 * n).toISOString().slice(0, 10)
export const id = z.coerce.number().int().positive().max(2147483647)
export const money = z.number().int().nonnegative().max(1e10)
export const phone = z.string().regex(/^(0|\+84)[35789]\d{8}$/)
export const name = z.string().trim().min(2).max(100)
export const email = z.email().max(254).toLowerCase()
export const reason = z.string().trim().min(2).max(300)
export const desk = ['ADMIN', 'RECEPTIONIST'],
  sales = [...desk, 'CUSTOMER'],
  all = [...sales, 'HOUSEKEEPING']
export function check(
  ok,
  status = 409,
  code = 'INVALID_STATE',
  message = 'Trạng thái không cho phép thao tác này',
) {
  if (!ok) throw Object.assign(Error(message), { status, code })
}
export function audit(run, r, action, target = '', result = 'OK', meta = null) {
  return run(queriesSQL.audit, {
    actor: r.user?.id,
    action,
    target: String(target),
    result,
    cid: r.cid || crypto.randomUUID(),
    meta,
  })
}
export function cookie(res, k, v, minutes = 10080) {
  res.cookie(k, v, {
    httpOnly: true,
    secure: env.demo,
    sameSite: 'lax',
    path: '/',
    maxAge: minutes * 60000,
  })
}
export const userSQL = queriesSQL.users
export async function identify(r, _res, next) {
  if (r.cookies.sid) {
    r.token = hash(r.cookies.sid)
    const [user] = await q(userSQL + queriesSQL.activeSession, { t: r.token })
    if (user) {
      r.user = { ...user, roles: [user.role] }
      await q(queriesSQL.touchSession, { t: r.token })
    }
  }
  next()
}
export function list(items, page = 1, pageSize = 100) {
  return {
    items: items.slice((page - 1) * pageSize, page * pageSize),
    page,
    pageSize,
    total: items.length,
  }
}
export const routes = []
export function endpoint(api, method, path, roles, schema, fn, status = 200) {
  routes.push({ method, path, roles, schema, status })
  api[method](path, async (r, res) => {
    if (roles) {
      check(r.user, 401, 'UNAUTHENTICATED', 'Vui lòng đăng nhập')
      check(roles.includes(r.user.role), 403, 'FORBIDDEN', 'Bạn không có quyền này')
    }
    if (r.params.id) r.item = id.parse(r.params.id)
    const data = schema?.parse(method === 'get' ? r.query : (r.body ?? {}))
    const result = await fn(r, data, res)
    if (!res.headersSent) res.status(status).json(result ?? { ok: true })
  })
}
