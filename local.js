import fs from 'node:fs'
import { createServer } from 'vite'
import { env, root } from './apps/api/src/config.js'
import { app } from './apps/api/src/app.js'
import { jobs } from './apps/api/src/jobs/worker.js'
import { close } from './apps/api/src/repositories/sql.js'
import { setTimeout as wait } from 'node:timers/promises'
if (env.demo || env.DB_NAME.endsWith('_Test')) throw Error('Local only')
const flag = root + '.preview-running'
if (process.argv.includes('--terminal') && fs.existsSync(flag)) {
  fs.unlinkSync(flag)
  await wait(2500)
}
const web = await createServer({ root: root + 'apps/web' })
await web.listen()
const api = app.listen(Number(env.PORT), '127.0.0.1', () =>
  console.log('VNHotel · http://localhost:5173 · OTP local chỉ hiển thị tại đây. Ctrl+C để dừng.'),
)
jobs()
if (process.argv.includes('--preview')) {
  fs.writeFileSync(flag, String(process.pid))
  const timer = setInterval(async () => {
    if (fs.existsSync(flag)) return
    clearInterval(timer)
    api.close()
    await web.close()
    await close()
    process.exit(0)
  }, 300)
}
