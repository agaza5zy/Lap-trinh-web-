import { agent } from './helper.js'
import { q, close } from '../src/repositories/sql.js'
const client = await agent(process.argv[2])
const [conn] = await q('select @@spid spid')
process.once('message', async ({ body, tag }) => {
  try {
    const response = await client.post('/bookings', body, tag)
    process.send({ status: response.status, body: response.body })
  } finally {
    await close()
    process.disconnect()
  }
})
process.send(conn)
