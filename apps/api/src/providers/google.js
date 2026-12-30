import * as queriesSQL from '../repositories/google.js'
import { jwtVerify, createRemoteJWKSet } from 'jose'
import argon2 from 'argon2'
import { z } from 'zod'
import { env as e } from '../config.js'
import { q, transaction } from '../repositories/sql.js'
import { cookie, hash, random, check, email, endpoint, audit } from '../services/core.js'
const keys = createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'))
export async function claims(token, nonce, key = keys, audience = e.GOOGLE_CLIENT_ID) {
  const { payload: p } = await jwtVerify(token, key, {
    audience,
    issuer: ['https://accounts.google.com', 'accounts.google.com'],
    algorithms: ['RS256'],
    requiredClaims: ['exp', 'sub', 'nonce', 'iat'],
  })
  check(p.nonce === nonce && p.email_verified === true && p.sub && p.sub.length <= 255)
  return { sub: p.sub, mail: email.parse(p.email), name: String(p.name || 'Khách Google').slice(0, 100) }
}
export async function resolveIdentity(run, data, link, user) {
  let [u] = await run(queriesSQL.identity, { sub: data.sub })
  if (link) {
    check(
      user?.id === link && user.role === 'CUSTOMER' && user.email === data.mail && user.verified && !u,
    )
    await run(queriesSQL.linkIdentity, { id: link, sub: data.sub })
    return user
  }
  if (!u) {
    if ((await run(queriesSQL.emailOwner, { mail: data.mail })).length) return null
    ;[u] = await run(queriesSQL.createAccount, data)
  } else check(u.status === 'ACTIVE' && u.role === 'CUSTOMER')

  return u
}
export async function consumeState(state, browser) {
  const [flow] = await q(queriesSQL.consumeFlow, { s: hash(state), b: hash(browser) })
  check(flow)
  return flow
}
export function google(api, session) {
  if (e.GOOGLE_ENABLED !== 'true') return
  const client_id = e.GOOGLE_CLIENT_ID,
    redirect_uri = e.GOOGLE_REDIRECT_URI
  async function start(res, link = null) {
    const browser = random(),
      nonce = random(),
      state = random(),
      verifier = random()
    cookie(res, 'oauth', browser, 10)
    await q(queriesSQL.startFlow, {
      link,
      s: hash(state),
      b: hash(browser),
      nonce,
      v: verifier,
    })
    return (
      'https://accounts.google.com/o/oauth2/v2/auth?' +
      new URLSearchParams({
        client_id,
        redirect_uri,
        response_type: 'code',
        scope: 'openid email profile',
        nonce,
        state,
        code_challenge: Buffer.from(hash(verifier), 'hex').toString('base64url'),
        code_challenge_method: 'S256',
      })
    )
  }
  api.get('/auth/google/start', async (r, res) => res.redirect(await start(res)))
  endpoint(
    api,
    'post',
    '/me/link-google',
    ['CUSTOMER'],
    z.strictObject({ password: z.string().max(256) }),
    async (r, d, res) => {
      const [u] = await q(queriesSQL.credential, { id: r.user.id })
      check(
        r.user.verified && u.password_hash && (await argon2.verify(u.password_hash, d.password)),
        403,
        'FORBIDDEN',
        'Cần xác thực lại tài khoản đã xác minh',
      )
      await audit(q, r, 'GOOGLE_LINK_START', r.user.id)
      return { url: await start(res, r.user.id) }
    },
  )
  api.get('/auth/google/callback', async (r, res) => {
    try {
      const { code, state } = z.object({ code: z.string(), state: z.string().length(64) }).parse(r.query)
      const flow = await consumeState(state, r.cookies.oauth)
      const response = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        body: new URLSearchParams({
          code,
          client_id,
          client_secret: e.GOOGLE_CLIENT_SECRET,
          redirect_uri,
          grant_type: 'authorization_code',
          code_verifier: flow.verifier,
        }),
        signal: AbortSignal.timeout(8000),
      })
      const data = await claims((await response.json()).id_token, flow.nonce)
      const path = await transaction(async (run) => {
        const u = await resolveIdentity(run, data, flow.link_id, r.user)
        if (!u) return '/login?error=conflict'
        await session(run, res, u.id, r.token)
        return u.username ? '/' : '/profile'
      })
      res.redirect(path)
    } catch {
      res.redirect('/login?error=google')
    }
  })
}
