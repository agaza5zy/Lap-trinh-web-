import { it, expect, afterAll } from 'vitest'
import request from 'supertest'
import { app } from '../src/app.js'
import { env, validate } from '../src/config.js'
import { q, close } from '../src/repositories/sql.js'
afterAll(close)
it('reject real mode', () => expect(() => validate({ ...process.env, APP_MODE: 'real' })).toThrow())
it('health and room integrity', async () => {
  expect(env.DB_NAME).toMatch(/_Test$/)
  await request(app).get('/api/v1/health/ready').expect(200)
  const rows = await q(
    'select t.code,count(*) n from rooms r join room_types t on t.id=r.room_type_id group by t.code',
  )
  expect(Object.fromEntries(rows.map((r) => [r.code, r.n]))).toEqual({
    STAFF: 20,
    SGL_STD: 110,
    SGL_DLX: 50,
    DBL_STD: 150,
    DBL_DLX: 70,
  })
})
