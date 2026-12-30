import * as queriesSQL from '../repositories/security.js'
import { z } from 'zod'
import argon2 from 'argon2'
import { check, endpoint, all, audit, mac } from './core.js'
import { q, transaction } from '../repositories/sql.js'
import { isFresh, personalQueries, recordFailure } from '../repositories/operations.js'
export async function fresh(run, r) {
  check(
    (await run(isFresh, { uid: r.user.id, token: r.token })).length,
    403,
    'REAUTH_REQUIRED',
    'Hãy xác thực lại trước khi tiếp tục',
  )
}
export async function attempt(username, action = 'check') {
  const p = { subject: mac('account:' + username.toLowerCase()) }
  if (action === 'fail') return transaction((run) => run(recordFailure, p))
  if (action === 'clear') return q(queriesSQL.clearFailures, p)
  check(!(await q(queriesSQL.failedAttempts, p)).length, 429, 'RATE_LIMITED', 'Thử lại sau 15 phút')
}
export function security(api) {
  endpoint(
    api,
    'post',
    '/auth/reauth',
    all,
    z.strictObject({ password: z.string().min(1).max(256) }),
    async (r, d) => {
      const [u] = await q(queriesSQL.credential, { id: r.user.id })
      check(u.password_hash, 403, 'OAUTH_REQUIRED', 'Vui lòng đăng nhập lại bằng Google')
      await attempt(u.username)
      if (!(await argon2.verify(u.password_hash, d.password))) {
        await attempt(u.username, 'fail')
        await audit(q, r, 'REAUTH', r.user.id, 'DENIED')
        check(false, 403, 'FORBIDDEN', 'Mật khẩu không đúng')
      }
      await attempt(u.username, 'clear')
      await transaction(async (run) => {
        await run(queriesSQL.reauthenticate, { token: r.token, id: r.user.id })
        await audit(run, r, 'REAUTH', r.user.id)
      })
    },
  )
  endpoint(api, 'get', '/me/privacy-requests', all, null, async (r) => ({
    items: await q(queriesSQL.privacyHistory, { id: r.user.id }),
  }))
  endpoint(api, 'post', '/me/export', all, z.strictObject({}), async (r, d, res) => {
    const result = await transaction(async (run) => {
      await fresh(run, r)
      const body = { generatedAt: new Date().toISOString(), currency: 'VND', simulated: true }
      for (const [k, sql] of Object.entries(personalQueries))
        body[k] = await run(sql, { uid: r.user.id })
      await run(queriesSQL.markExported, { id: r.user.id })
      await audit(run, r, 'PERSONAL_EXPORT', r.user.id)
      return body
    })
    res.attachment('VNHotel-data.json').json(result)
  })
}
