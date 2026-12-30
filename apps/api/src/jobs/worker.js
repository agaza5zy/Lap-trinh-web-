import * as queriesSQL from '../repositories/worker.js'
import { reconcile } from '../repositories/operations.js'
import cron from 'node-cron'
import { transaction, q } from '../repositories/sql.js'
import { expire } from '../services/inventory.js'
import { send } from '../providers/mail.js'
import { env } from '../config.js'
import { notificationMessage } from '../providers/notification.js'
export async function reminders(run) {
  await run(queriesSQL.remind)
}
export async function dispatch(deliver = send, filter = null) {
  const rows = await transaction((run) => run(queriesSQL.leaseMail, { filter }))
  for (const row of rows) {
    const b = JSON.parse(row.payload)
    let status = 'SENT'
    try {
      const message = notificationMessage(row.template, b)
      await deliver(row.recipient, message.subject, message.text)
    } catch {
      status = row.attempts >= 5 ? 'FAILED' : 'PENDING'
    }
    await q(queriesSQL.finishMail, { status, id: row.id })
  }
}
export function jobs() {
  const safe = (fn) => () => fn().catch(() => console.error('VNHotel job failed'))
  cron.schedule(
    '* * * * *',
    safe(() => transaction(expire)),
  )
  if (env.EMAIL_PROVIDER !== 'disabled')
    cron.schedule(
      '*/30 * * * * *',
      safe(() => dispatch()),
    )
  cron.schedule(
    '*/15 * * * *',
    safe(() =>
      transaction(async (run) => {
        await expire(run)
        await reminders(run)
        await reconcile(run)
        await run(queriesSQL.expirePayments)
      }),
    ),
  )
}
