import nodemailer from 'nodemailer'
import { env as e } from '../config.js'
import { check } from '../services/core.js'
const smtp =
  e.EMAIL_PROVIDER === 'smtp' &&
  nodemailer.createTransport({
    host: e.SMTP_HOST,
    port: +e.SMTP_PORT,
    secure: +e.SMTP_PORT === 465,
    requireTLS: true,
    auth: { user: e.SMTP_USER, pass: e.SMTP_PASSWORD },
    connectionTimeout: 8000,
  })
export async function send(to, subject, text) {
  check(e.EMAIL_PROVIDER !== 'disabled', 503, 'EMAIL_DISABLED', 'Chưa cấu hình email')
  if (smtp) return smtp.sendMail({ from: e.SMTP_USER, to, subject: 'VNHotel · ' + subject, text })
  if (!e.demo) console.info('VNHotel local', to, subject, text)
}
