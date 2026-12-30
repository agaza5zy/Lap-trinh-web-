import * as queriesSQL from '../repositories/auth.js'
import { attempt, fresh } from './security.js'
import { policy } from './inventory.js'
import { z } from 'zod'
import argon2 from 'argon2'
import { randomInt } from 'node:crypto'
import { q, transaction } from '../repositories/sql.js'
import { env as e } from '../config.js'
import {
  endpoint,
  check,
  random,
  hash,
  mac,
  equal,
  cookie,
  day,
  all,
  userSQL,
  email,
  phone,
  name,
  audit,
} from './core.js'
import { send } from '../providers/mail.js'
import { google } from '../providers/google.js'
const password = z
  .string()
  .min(12)
  .max(256)
  .refine((x) => !['password1234', '123456789012', 'qwertyuiop12'].includes(x.toLowerCase()))
const username = z
  .string()
  .trim()
  .regex(/^\w{4,30}$/)
  .toLowerCase()
const profile = {
  fullName: name,
  phone,
  birthDate: z.iso
    .date()
    .refine((x) => x >= '1900-01-01' && x <= String(+day().slice(0, 4) - 18) + day().slice(4)),
}
const otp = z.string().regex(/^\d{6}$/),
  identifier = z.string().trim().toLowerCase().max(254)
const dummy = argon2.hash(random())

export async function session(run, res, id, previous, refresh = false) {
  const sid = random()
  await run(queriesSQL.issueSession, { id, t: hash(sid), prev: previous, refresh: +refresh })
  cookie(res, 'sid', sid)
}
const revoke = (run, id) => run(queriesSQL.revokeSessions, { id })
async function issue(user, purpose, destination = user?.email) {
  if (!user) return
  const code = String(randomInt(1000000)).padStart(6, '0')
  const ok = await transaction(async (run) => {
    const [row] = await run(queriesSQL.otpRate, { id: user.id })
    if (row.n >= 5 || Date.now() - row.latest < 60000) return false
    await run(queriesSQL.createOtp, {
      id: user.id,
      purpose,
      destination,
      digest: mac(user.id + purpose + code, e.OTP_HMAC_KEY),
    })
    return true
  })
  if (ok) await send(destination, 'Xác minh ' + purpose, code)
}
async function verify(user, purpose, code, action) {
  const result = await transaction(async (run) => {
    if (!user) return
    const [a] = await run(queriesSQL.activeOtp, { id: user.id, purpose })
    if (!a) return
    const valid = equal(mac(user.id + purpose + code, e.OTP_HMAC_KEY), a.otp_hmac)
    await run(queriesSQL.countAttempt, { ok: +valid, id: a.id })
    if (valid) {
      await action(run, a)
      return true
    }
  })
  check(result, 400, 'OTP_INVALID', 'Mã sai, đã sử dụng hoặc hết hạn')
}
const find = async (x) => (await q(queriesSQL.byIdentifier, { x }))[0]
const failures = new Map()
export function auth(api) {
  const post = (path, schema, fn, status, roles) =>
    endpoint(api, 'post', path, roles, z.strictObject(schema), fn, status)
  api.get('/config/public', async (_r, res) => {
    const settings = await policy(q)
    res.json({
      hotelName: settings.hotelName,
      appMode: e.APP_MODE,
      demoPaymentsEnabled: false,
      bookingPaymentAmount: 5000,
      authProviders: { google: e.GOOGLE_ENABLED === 'true', apple: false },
      emailRegistrationAvailable: e.EMAIL_PROVIDER !== 'disabled',
      emailDelivery:
        e.EMAIL_PROVIDER === 'console' ? 'console' : e.EMAIL_PROVIDER === 'smtp' ? 'email' : 'disabled',
      paymentOptions: [
        { method: 'BIDV', label: 'BIDV – VietQR', provider: 'manual-qr' },
        { method: 'MOMO', label: 'MoMo', provider: 'manual-qr' },
      ],
    })
  })
  post(
    '/auth/register',
    { username, password, confirmPassword: password, email, ...profile, acceptPolicy: z.literal(true) },
    async (r, d) => {
      check(d.password === d.confirmPassword, 400, 'MISMATCH', 'Mật khẩu không trùng')
      check(e.EMAIL_PROVIDER !== 'disabled', 503, 'EMAIL_DISABLED', 'Chưa cấu hình email')
      const digest = await argon2.hash(d.password)
      const [u] = await transaction(async (run) => {
        check(
          !(
            await run(queriesSQL.duplicateAccount, {
              u: d.username,
              m: d.email,
            })
          ).length,
          409,
          'DUPLICATE',
          'Tên hoặc email đã tồn tại',
        )
        return run(queriesSQL.registerAccount, {
          username: d.username,
          email: d.email,
          digest,
          fullName: d.fullName,
          phone: d.phone,
          birthDate: d.birthDate,
        })
      })
      await issue({ ...u, email: d.email }, 'verify').catch(() => {
        check(false, 503, 'EMAIL_FAILED', 'Đã tạo tài khoản, vui lòng gửi lại mã sau 60 giây')
      })
      return { userId: u.id, verificationRequired: true }
    },
    201,
  )
  post(
    '/auth/verify-email',
    { email, otp },
    async (r, d) => {
      const u = await find(d.email)
      await verify(u, 'verify', d.otp, (run, a) =>
        run(queriesSQL.verifyEmail, {
          id: u.id,
          mail: a.destination,
        }),
      )
    },
    204,
  )
  post(
    '/auth/resend',
    { email },
    async (r, d) => {
      const u = await find(d.email)
      if (!u?.email_verified_at) await issue(u, 'verify').catch(() => {})
    },
    202,
  )
  post(
    '/auth/forgot',
    { identifier },
    async (r, d) => {
      const u = await find(d.identifier)
      if (u?.password_hash && u.email_verified_at) await issue(u, 'reset').catch(() => {})
    },
    202,
  )
  post('/auth/verify-otp', { identifier, otp }, async (r, d) => {
    const u = await find(d.identifier),
      resetToken = random()
    await verify(u, 'reset', d.otp, (run, a) => {
      check(u.email === a.destination)
      return run(queriesSQL.saveReset, {
        digest: hash(resetToken),
        id: u.id,
      })
    })
    return { resetToken }
  })
  post(
    '/auth/reset',
    { resetToken: z.string().length(64), newPassword: password },
    async (r, d) => {
      const digest = await argon2.hash(d.newPassword)
      const mail = await transaction(async (run) => {
        const [u] = await run(queriesSQL.consumeReset, { token: hash(d.resetToken) })
        check(u, 400, 'RESET_INVALID', 'Yêu cầu đã hết hạn')
        await revoke(run, u.id)
        await run(queriesSQL.invalidateOtps, { id: u.id })
        return (await run(queriesSQL.resetPassword, { id: u.id, digest }))[0].email
      })
      await send(mail, 'Bảo mật', 'Mật khẩu đã thay đổi').catch(() => {})
    },
    204,
  )
  post(
    '/auth/login',
    { username, password: z.string().max(256), otp: otp.optional() },
    async (r, d, res) => {
      const now = Date.now()
      for (const [k, v] of failures) if (v.until <= now) failures.delete(k)
      await attempt(d.username)
      const keys = ['ip:' + r.ip]
      check(
        keys.every((k) => (failures.get(k)?.count || 0) < 5),
        429,
        'RATE_LIMITED',
        'Thử lại sau 15 phút',
      )
      const u = await find(d.username)
      const valid = await argon2.verify(u?.password_hash || (await dummy), d.password)
      if (!valid || !u?.password_hash) {
        await attempt(d.username, 'fail')
        for (const k of keys)
          failures.set(k, { count: (failures.get(k)?.count || 0) + 1, until: now + 900000 })
        await audit(q, r, 'login', u?.id, 'DENIED')
        check(false, 401, 'INVALID_LOGIN', 'Tên đăng nhập hoặc mật khẩu chưa đúng')
      }
      await attempt(d.username, 'clear')
      const [user] = await q(userSQL + queriesSQL.byUserId, { id: u.id })
      if (user.role === 'ADMIN' && e.ADMIN_MFA === 'true') {
        if (!d.otp) {
          await issue(u, 'admin')
          return { mfaRequired: true }
        }
        await verify(u, 'admin', d.otp, async (run, a) => {
          check(a.destination === u.email)
          await audit(run, r, 'MFA', u.id)
        })
      }
      await transaction(async (run) => {
        const [fresh] = await run(queriesSQL.activeCredential, { id: u.id, digest: u.password_hash })
        check(fresh, 401, 'INVALID_LOGIN', 'Vui lòng đăng nhập lại')
        await session(run, res, u.id, r.token)
        await audit(run, { ...r, user }, 'login', u.id)
      })
      return { user: { ...user, roles: [user.role] } }
    },
  )
  post(
    '/auth/logout',
    {},
    async (r, d, res) => {
      await q(queriesSQL.logout, { t: r.token })
      cookie(res, 'sid', '', 0)
    },
    204,
    all,
  )
  post(
    '/auth/refresh',
    {},
    (r, d, res) =>
      transaction(async (run) => {
        check(
          (await run(queriesSQL.validateRefresh, { t: r.token })).length,
          401,
          'UNAUTHENTICATED',
          'Phiên hết hạn',
        )
        await session(run, res, r.user.id, r.token, true)
      }),
    204,
    all,
  )
  endpoint(api, 'get', '/me', all, null, (r) => ({ user: r.user }))
  endpoint(
    api,
    'patch',
    '/me',
    all,
    z.strictObject({ ...profile, username, acceptPolicy: z.literal(true) }),
    async (r, d) => {
      await transaction((run) =>
        run(queriesSQL.updateProfile, {
          id: r.user.id,
          fullName: d.fullName,
          phone: d.phone,
          birthDate: d.birthDate,
          username: d.username,
        }),
      )
    },
  )
  post(
    '/me/change-password',
    { password: z.string().max(256), newPassword: password },
    async (r, d) => {
      const u = await find(r.user.email)
      check(
        u.password_hash && (await argon2.verify(u.password_hash, d.password)),
        403,
        'FORBIDDEN',
        'Mật khẩu sai',
      )
      const digest = await argon2.hash(d.newPassword)
      await transaction(async (run) => {
        await run(queriesSQL.changePassword, { digest, id: u.id })
        await revoke(run, u.id)
      })
    },
    204,
    all,
  )
  post(
    '/me/email',
    { email, password: z.string().max(256) },
    async (r, d) => {
      const u = await find(r.user.email)
      check(
        u.password_hash && (await argon2.verify(u.password_hash, d.password)),
        403,
        'FORBIDDEN',
        'Mật khẩu sai',
      )
      await issue(u, 'change', d.email)
    },
    202,
    all,
  )
  post(
    '/me/verify-email',
    { otp },
    async (r, d) => {
      await verify(r.user, 'change', d.otp, async (run, a) => {
        await run(queriesSQL.updateEmail, { mail: a.destination, id: r.user.id })
        await revoke(run, r.user.id)
      })
      await send(r.user.email, 'Bảo mật', 'Địa chỉ email đã thay đổi').catch(() => {})
    },
    204,
    all,
  )
  post(
    '/me/privacy-requests',
    { kind: z.enum(['EXPORT', 'CORRECT', 'DELETE']) },
    async (r, d) => {
      if (d.kind === 'DELETE') {
        check(
          r.user.role === 'CUSTOMER',
          403,
          'FORBIDDEN',
          'Tài khoản nhân viên do quản trị viên quản lý',
        )
        await fresh(q, r)
      }
      await q(queriesSQL.createPrivacyRequest, {
        uid: r.user.id,
        kind: d.kind,
      })
    },
    202,
    all,
  )
  google(api, session)
}
