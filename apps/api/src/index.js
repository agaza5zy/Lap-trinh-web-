import { jobs } from './jobs/worker.js'
import { app } from './app.js'
import { env } from './config.js'
app.listen(+env.PORT, env.demo ? '0.0.0.0' : '127.0.0.1', () => console.log('VNHotel API', env.PORT))

jobs()
