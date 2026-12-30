import fs from 'node:fs'
import { randomBytes } from 'node:crypto'
const random = () => randomBytes(32).toString('hex')
const name = 'VNHotel_Lab_' + random().slice(0, 8)
let file = fs
  .readFileSync('.env.example', 'utf8')
  .replace('VNHotel_Lab_', name)
  .replace('SEED_CONFIRM=', 'SEED_CONFIRM=' + name)
  .replace(
    /^(DB_PASSWORD|SESSION_SECRET|OTP_HMAC_KEY|MOCK_WEBHOOK_SECRET|SEED_\w+_PASSWORD)=$/gm,
    (_, key) => key + '=Az9!' + random(),
  )
if (process.argv.includes('--windows'))
  file = file
    .replace('DB_WINDOWS=false', 'DB_WINDOWS=true')
    .replace('DB_SERVER=localhost', 'DB_SERVER=.\\SQLEXPRESS')
fs.writeFileSync('.env', file, { flag: 'wx', mode: 0o600 })
console.log('Đã tạo .env riêng. Xem SEED_*_PASSWORD tại máy, không chia sẻ tệp.')
