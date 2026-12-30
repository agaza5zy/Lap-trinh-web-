import { it, expect, afterAll } from 'vitest'
import { agent } from './helper.js'
import { q, close } from '../src/repositories/sql.js'
import { day } from '../src/services/core.js'
import { eventFor, sign, settle, cancelPrice } from '../src/services/finance.js'
afterAll(close)
it('policy boundaries', () => {
  const b = { checkIn: '2027-01-01', paid: 101, policy_snapshot: '{"checkIn":14,"half":24,"full":72}' }
  expect(
    [72, 24, 23].map(
      (n) => cancelPrice(b, false, Date.parse(b.checkIn) + (7 - n) * 3600000).refundAmount,
    ),
  ).toEqual([101, 50, 0])
})
it('mock channels, retry, signature, replay, refund', async () => {
  const a = await agent('guest1'),
    other = await agent('guest2'),
    admin = await agent('admin')
  const d = { checkIn: day(20), checkOut: day(21), guests: 1, roomTypeId: 2 }
  const v = (await a.post('/quotes', d).expect(200)).body
  const book = async () =>
    (
      await a
        .post('/bookings', {
          ...d,
          expectedTotal: v.total,
          policyVersion: v.policyVersion,
          guestName: 'An An',
          guestEmail: 'a@example.test',
          guestPhone: '0900000000',
        })
        .expect(201)
    ).body.id
  const id = await book()
  const url = '/bookings/' + id
  for (const [method, scenario] of [
    ['MOMO', 'CANCEL'],
    ['BANK_QR', 'FAILURE'],
    ['VNPAY', 'SUCCESS'],
  ]) {
    const token = crypto.randomUUID()
    const { body: p } = await a.post(url + '/payments', { method, provider: 'mock' }, token).expect(201)
    expect((await a.post(url + '/payments', { method, provider: 'mock' }, token)).body.id).toBe(p.id)
    await other.get('/payments/' + p.id).expect(404)
    const checkout = (await a.get('/payments/' + p.id).expect(200)).body
    expect(checkout.qr).toMatch(/^data:image\/png;base64,/)
    expect(checkout.isSimulated).toBe(true)
    expect(checkout.amount).toBe(v.total)
    const action = '/demo/payments/' + p.id + '/action'
    await a.post(action, { scenario, amount: 1 }).expect(400)
    const result = (await a.post(action, { scenario }).expect(200)).body
    expect(result.bookingStatus).toBe(scenario === 'SUCCESS' ? 'CONFIRMED' : 'PENDING_PAYMENT')
  }
  const { body: f } = await a.post(url + '/cancel', { reason: 'Đổi kế hoạch' }).expect(200)
  expect(f.refundAmount).toBe(v.total)
  const approve = '/refunds/' + f.refundId + '/approve'
  await a.post(approve, { reason: 'Test' }).expect(403)
  await admin.post(approve, { reason: 'Test' }).expect(200)
  await admin.post(approve, { reason: 'Test' }).expect(409)
  const late = await book()
  const { body: p } = await a
    .post('/bookings/' + late + '/payments', { method: 'BANK_QR', provider: 'mock' })
    .expect(201)
  const event = eventFor((await q('select * from payments where id=@id', { id: p.id }))[0], 'SUCCESS')
  await q('update bookings set expires_at=dateadd(minute,-1,sysutcdatetime()) where id=@id', {
    id: late,
  })
  await expect(settle(event, 'bad')).rejects.toThrow()
  const wrong = { ...event, amount: 1 }
  await expect(settle(wrong, sign(wrong))).rejects.toThrow()
  await Promise.all([1, 2].map(() => settle(event, sign(event))))
  expect((await a.get('/bookings/' + late)).body.status).toBe('CONFIRMED')
  expect(await q('select * from payment_events where payment_id=@id', { id: p.id })).toHaveLength(1)
  await a.post('/bookings/' + late + '/cancel', { reason: 'Test' }).expect(200)
})
