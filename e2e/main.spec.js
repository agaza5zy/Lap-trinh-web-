import { test, expect } from '@playwright/test'
import { preview } from 'vite'
let server, web, env, close, otp, logger
test.beforeAll(async () => {
  Object.assign(process.env, {
    E2E: '1',
    FRONTEND_ORIGIN: 'http://localhost:5174',
    PUBLIC_API_URL: 'http://localhost:5174/api/v1',
  })
  env = (await import('../apps/api/src/config.js')).env
  expect(env.DB_NAME.endsWith('_Test')).toBeTruthy()
  close = (await import('../apps/api/src/repositories/sql.js')).close
  const { app } = await import('../apps/api/src/app.js')
  logger = console.info
  console.info = (...args) => {
    if (args[0] === 'VNHotel local') otp = args.at(-1)
    else logger(...args)
  }
  server = app.listen(4001, '127.0.0.1')
  web = await preview({
    root: 'apps/web',
    configFile: false,
    preview: {
      host: 'localhost',
      port: 5174,
      strictPort: true,
      proxy: { '/api': 'http://127.0.0.1:4001' },
    },
  })
})
test.afterAll(async () => {
  if (logger) console.info = logger
  server?.close()
  await web?.close()
  await close?.()
})
const btn = (page, name) => page.getByRole('button', { name, exact: true })
async function login(p, u, password = env['SEED_' + u.toUpperCase() + '_PASSWORD']) {
  await p.goto('/login')
  await p.locator('[name=username]').fill(u)
  await p.locator('[name=password]').fill(password)
  await btn(p, 'Đăng nhập').click()
  await expect(p).not.toHaveURL(/login/)
}
test('responsive and catalog', async ({ page: p }) => {
  p.on('pageerror', (e) => console.error(e.message))
  for (const width of [1366, 768, 360]) {
    await p.setViewportSize({ width, height: 900 })
    await p.goto('/')
    await expect(p.locator('.room')).toHaveCount(4)
    await p.screenshot({ path: 'test-results/home-' + width + '.jpg', quality: 80 })
    expect(await p.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
  }
  await p.getByRole('button', { name: /Nhận phòng/ }).click()
  await expect(p.getByRole('dialog')).toBeVisible()
  await btn(p, 'Đóng').click()
  await btn(p, 'Tìm phòng').click()
  await p.locator('.room').first().click()
  await expect(p.locator('.calendar')).toBeVisible()
  await p.reload()
  await expect(p.locator('.calendar')).toBeVisible()
})
test('register OTP login booking QR and cancel', async ({ page: p }) => {
  p.on('pageerror', (e) => console.error(e.message))
  p.on('response', (res) => {
    if (res.status() >= 400 && !res.url().endsWith('/me')) console.log(res.status(), res.url())
  })
  const username = 'e' + Date.now(),
    password = crypto.randomUUID()
  await p.goto('/register')
  for (const [k, v] of Object.entries({
    username,
    fullName: 'Hà An',
    email: username + '@example.test',
    phone: '0900000000',
    birthDate: '1995-01-01',
    password,
    confirmPassword: password,
  }))
    await p.locator('[name=' + k + ']').fill(v)
  await p.locator('[type=checkbox]').check()
  await btn(p, 'Đăng ký').click()
  await expect(p).toHaveURL(/verify-email/)
  await p.locator('[name=otp]').fill(otp)
  await btn(p, 'Xác minh email').click()
  await expect(p).toHaveURL(/login/)
  await login(p, username, password)
  await p.locator('.room').first().click()
  await p.getByRole('link', { name: 'Đặt phòng', exact: true }).click()
  await p.locator('[type=checkbox]').check()
  await btn(p, 'Tiếp tục thanh toán 5.000 ₫').click()
  await expect(p.locator('.payment-amount')).toHaveText('5.000 ₫')
  await expect(btn(p, 'Mô phỏng thành công')).toHaveCount(0)
  await p.getByRole('link', { name: '← Quay lại chi tiết đơn' }).click()
  await btn(p, 'Hủy đơn đồ án').click()
  await p.locator('[name=reason]').fill('Đổi kế hoạch')
  p.on('dialog', (d) => d.accept())
  await btn(p, 'Xác nhận hủy').click()
  await expect(p.locator('.pill').first()).toHaveText('Đã hủy')
})
test('operations by role', async ({ page: p }) => {
  await login(p, 'admin')
  await expect(p.getByText('Thực thu', { exact: true })).toBeVisible()
  await p.goto('/admin/rooms')
  await expect(p.locator('tbody tr')).toHaveCount(20)
  await p.goto('/admin/settings')
  await expect(p.locator('[name="Giờ nhận"]')).toBeVisible()
  await p.context().clearCookies()
  await login(p, 'desk')
  await expect(p.getByText('Lịch lễ tân', { exact: true })).toBeVisible()
  await p.goto('/admin')
  await expect(p).toHaveURL(/403/)
  await p.context().clearCookies()
  await login(p, 'clean')
  await expect(p.getByText('Phòng 101', { exact: true })).toBeVisible()
})
test('staff cannot create a new simulated booking', async ({ page: p }) => {
  await login(p, 'desk')
  await p.goto('/booking?roomTypeId=2')
  await expect(p).toHaveURL(/403/)
})
