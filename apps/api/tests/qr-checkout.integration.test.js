import { afterAll, expect, it } from 'vitest'
import { agent } from './helper.js'
import { q, close } from '../src/repositories/sql.js'
import { day, random } from '../src/services/core.js'
import { env } from '../src/config.js'
afterAll(close)
it('SQL Server: new booking transfer persisted once, admin receipt and refund, legacy ledger untouched', async () => {
  expect(env.DB_NAME).toMatch(/_Test$/)
  const user = await agent('guest1'),
    other = await agent('guest2'),
    admin = await agent('admin')
  const [original] = await q('select * from experience_settings where id=1')
  const image =
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aX1sAAAAASUVORK5CYII='
  await q(
    "update experience_settings set enabled=1,bidv_image=@image,bidv_mime='image/png',momo_image=@image,momo_mime='image/png' where id=1",
    { image },
  )
  let id
  try {
    const d = { roomTypeId: 2, checkIn: day(90), checkOut: day(91), guests: 1 }
    const quote = (await user.post('/quotes', d).expect(200)).body
    const b = (
      await user
        .post('/bookings', {
          ...d,
          guestName: 'QR Test',
          guestEmail: 'qr@example.test',
          guestPhone: '0900000000',
          expectedTotal: quote.total,
          policyVersion: quote.policyVersion,
        })
        .expect(201)
    ).body
    id = b.id
    expect(b.qr_checkout).toBeTruthy()
    const url = '/bookings/' + id
    await other.get(url + '/qr-payment').expect(404)
    const create = () => user.post(url + '/qr-payment', { method: 'BIDV', consent: true }).expect(201)
    const r = (await create()).body
    expect(r.transfer.amount).toBe(5000)
    expect((await create()).body.transfer.id).toBe(r.transfer.id)
    expect(
      await q('select id from experience_transfers where booking_id=@id and is_booking_payment=1', {
        id,
      }),
    ).toHaveLength(1)
    await user
      .get(url + '/qr-image')
      .expect(200)
      .expect('Content-Type', /image\/png/)
    await user.post(url + '/qr-report', { confirm: true }).expect(200)
    expect((await user.get(url)).body.status).toBe('PENDING_PAYMENT')
    const action = '/admin/experience/transfers/' + r.transfer.id
    const receive = {
      action: 'receive',
      reference: 'TEST-' + random().slice(0, 20),
      amount: 5000,
      confirm: true,
    }
    await user.post(action, receive).expect(403)
    await admin.post(action, { ...receive, amount: 1 }).expect(400)
    await admin.post(action, receive).expect(200)
    expect((await user.get(url)).body.status).toBe('CONFIRMED')
    expect(await q('select id from payments where booking_id=@id', { id })).toHaveLength(0)
    await admin
      .post(action, {
        action: 'refund',
        reference: 'TEST-REFUND-' + random().slice(0, 20),
        amount: 5000,
        confirm: true,
      })
      .expect(200)
    expect((await user.get(url + '/qr-payment')).body.transfer.status).toBe('REFUNDED')
  } finally {
    await q(
      'update experience_settings set enabled=@enabled,bidv_image=@bidv,bidv_mime=@bm,momo_image=@momo,momo_mime=@mm where id=1',
      {
        enabled: Number(original.enabled),
        bidv: original.bidv_image,
        bm: original.bidv_mime,
        momo: original.momo_image,
        mm: original.momo_mime,
      },
    )
    if (id)
      await q(
        "update bookings set expires_at=sysutcdatetime() where id=@id and status='PENDING_PAYMENT'",
        { id },
      )
  }
})
