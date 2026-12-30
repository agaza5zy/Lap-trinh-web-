import request from 'supertest'
import { app } from '../src/app.js'
import { env } from '../src/config.js'
export async function agent(username, password) {
  if (!env.DB_NAME.endsWith('_Test')) throw Error('Test DB only')
  const a = request.agent(app)
  const url = '/api/v1'
  const { body } = await a.get(url + '/auth/csrf')
  a.set('X-CSRF-Token', body.token)
  const client = {
    get: (p) => a.get(url + p),
    post: (p, d = {}, key = crypto.randomUUID()) =>
      a
        .post(url + p)
        .set('Idempotency-Key', key)
        .send(d),
    patch: (p, d) => a.patch(url + p).send(d),
  }
  if (username)
    await client
      .post('/auth/login', {
        username,
        password: password || env['SEED_' + username.toUpperCase() + '_PASSWORD'],
      })
      .expect(200)
  return client
}
