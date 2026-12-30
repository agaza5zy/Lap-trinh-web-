import { config } from 'dotenv'
import { z } from 'zod'
import { fileURLToPath } from 'node:url'
export const root = fileURLToPath(new URL('../../../', import.meta.url))
config({ path: root + '.env', quiet: true })
export function validate(x) {
  const key = z
    .string()
    .min(32)
    .refine((s) => new Set(s).size >= 10)
  const yes = z.literal('true')
  const e = z
    .object({
      APP_MODE: z.enum(['local', 'demo']),
      DEMO_DATA_ONLY: yes,
      DEMO_PAYMENTS_ENABLED: yes,
      PAYMENT_PROVIDERS: z.literal('mock'),
      APPLE_ENABLED: z.literal('false'),
      SESSION_SECRET: key,
      OTP_HMAC_KEY: key,
      MOCK_WEBHOOK_SECRET: key,
      DB_NAME: z.string().regex(/^VNHotel_Lab_[a-f0-9]{8}$/),
      FRONTEND_ORIGIN: z.url(),
      GOOGLE_ENABLED: z.enum(['true', 'false']),
      EMAIL_PROVIDER: z.enum(['smtp', 'console', 'disabled']),
    })
    .passthrough()
    .safeParse(x)
  if (!e.success) throw Error('Cấu hình sai: ' + e.error.issues.map((i) => i.path.join('.')).join(','))
  const demo = x.APP_MODE === 'demo'
  if (
    (x.ADMIN_MFA === 'true' && x.EMAIL_PROVIDER === 'disabled') ||
    !['local', 'azure'].includes(x.STORAGE_PROVIDER) ||
    (x.STORAGE_PROVIDER === 'azure' && !x.AZURE_STORAGE_CONNECTION_STRING) ||
    new Set([x.SESSION_SECRET, x.OTP_HMAC_KEY, x.MOCK_WEBHOOK_SECRET]).size !== 3 ||
    x.PUBLIC_API_URL !== x.FRONTEND_ORIGIN + '/api/v1' ||
    new URL(x.FRONTEND_ORIGIN).origin !== x.FRONTEND_ORIGIN ||
    (demo
      ? x.NODE_ENV !== 'production' ||
        x.EMAIL_PROVIDER === 'console' ||
        !x.FRONTEND_ORIGIN.startsWith('https://') ||
        x.DB_TRUST_CERT !== 'false' ||
        x.DB_WINDOWS === 'true'
      : !['test', 'development'].includes(x.NODE_ENV) ||
        x.FRONTEND_ORIGIN !== (x.E2E === '1' ? 'http://localhost:5174' : 'http://localhost:5173')) ||
    (x.GOOGLE_ENABLED === 'true' &&
      (!x.GOOGLE_CLIENT_ID ||
        !x.GOOGLE_CLIENT_SECRET ||
        x.GOOGLE_REDIRECT_URI !== x.PUBLIC_API_URL + '/auth/google/callback')) ||
    (x.EMAIL_PROVIDER === 'smtp' && (!x.SMTP_HOST || !x.SMTP_USER || !x.SMTP_PASSWORD)) ||
    (x.DB_WINDOWS !== 'true' && (!x.DB_USER || !x.DB_PASSWORD))
  )
    throw Error('Cấu hình không an toàn')
  return {
    ...x,
    demo,
    DB_NAME:
      x.DB_NAME + (x.VITEST || process.argv.includes('--test-db') || x.E2E === '1' ? '_Test' : ''),
  }
}
export const env = validate(process.env)
