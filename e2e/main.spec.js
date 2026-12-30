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
  await btn(p, 'Giữ phòng 15 phút').click()
  await p.getByRole('link', { name: 'Chuyển khoản / kiểm tra trạng thái' }).click()
  await expect(p.locator('.payment-amount')).toHaveText('5.000 ₫')
  await expect(btn(p, 'Mô phỏng thành công')).toHaveCount(0)
  await p.getByRole('link', { name: '← Quay lại chi tiết đơn' }).click()
  await btn(p, 'Xem trước tiền hoàn').click()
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
test('desk cash checkout and clean', async ({ page: p }) => {
  test.setTimeout(125000)
  // Respect the per-IP window shared by all browser contexts.
  await new Promise((resolve) => setTimeout(resolve, 61000))
  p.on('dialog', (d) => d.accept())
  p.on('pageerror', (err) => console.log(err.message))
  p.on('response', (r) => {
    if (r.status() >= 400 || r.url().includes('checkin')) console.log(r.status(), r.url())
  })
  await login(p, 'desk')
  await p.goto('/staff/shift')
  const opening = p.locator('.panel').filter({ hasText: 'Mở ca ·' })
  await opening.locator('[name=amount]').fill('0')
  await opening.locator('[name=note]').fill('Kiểm thử tại quầy')
  await opening.getByRole('button').click()
  await expect(p.getByText('Đóng ca · Tiền kiểm đếm')).toBeVisible()
  await p.goto(
    '/rooms?checkIn=' +
      new Date(Date.now() + 25200000).toISOString().slice(0, 10) +
      '&checkOut=' +
      new Date(Date.now() + 111600000).toISOString().slice(0, 10) +
      '&guests=1',
  )
  await p.locator('.room').first().click()
  await p.getByRole('link', { name: 'Đặt phòng', exact: true }).click()
  for (const [k, v] of Object.entries({
    guestName: 'An Lâm',
    guestEmail: 'desk@example.test',
    guestPhone: '0900000000',
  }))
    await p.locator('[name=' + k + ']').fill(v)
  await p.locator('[type=checkbox]').check()
  await btn(p, 'Xác nhận đơn tại quầy').click()
  await p.getByRole('checkbox', { name: /Đã đối chiếu thông tin/ }).check()
  await btn(p, 'Nhận phòng').click()
  await expect(p.locator('.pill').first()).toHaveText('Đang ở')
  await p.getByRole('combobox', { name: /Dịch vụ/ }).selectOption('1')
  await btn(p, 'Thêm dịch vụ').click()
  await expect(p.getByText(/Ăn sáng × 1/)).toBeVisible()
  const collected = await p.locator('[name=amount]').inputValue()
  await btn(p, 'Ghi nhận thu mô phỏng').click()
  await expect(p.getByText('Còn thiếu 0 ₫')).toBeVisible()
  await btn(p, 'Trả phòng').click()
  await expect(p.locator('.pill').first()).toHaveText('Đã trả phòng')
  const number = (await p.locator('h3').first().innerText()).split('Phòng ')[1]
  await p.goto('/staff/shift')
  const closing = p.locator('.panel').filter({ hasText: 'Đóng ca ·' })
  await closing.locator('[name=amount]').fill(collected)
  await closing.locator('[name=note]').fill('Bàn giao đủ')
  await closing.getByRole('button').click()
  await expect(p.getByText('Mở ca · Tiền đầu ca')).toBeVisible()
  await p.context().clearCookies()
  await login(p, 'clean')
  const room = p.locator('.panel').filter({ has: p.getByText('Phòng ' + number, { exact: true }) })
  await room.getByRole('button', { name: 'Đang dọn' }).click()
  await room.getByRole('button', { name: 'Sạch' }).click()
  await expect(room.locator('.pms-status').filter({ hasText: /^Sạch$/ })).toBeVisible()
})
