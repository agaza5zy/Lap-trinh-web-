import { test, expect } from '@playwright/test'
import { preview } from 'vite'
let web
test.use({
  launchOptions: process.env.PW_CHROMIUM_PATH ? { executablePath: process.env.PW_CHROMIUM_PATH } : {},
})
test.beforeAll(async () => {
  web = await preview({
    root: 'apps/web',
    configFile: false,
    preview: { host: '127.0.0.1', port: 5177, strictPort: true },
  })
})
test.afterAll(async () => {
  await web?.close()
})
test('receptionist confirms guest and OTP before assigning a specific room', async ({ page }) => {
  const day = (n) => new Date(Date.now() + 25200000 + n * 86400000).toISOString().slice(0, 10)
  const booking = {
    id: 12,
    code: 'VNTEST',
    name: 'Đơn thường',
    guest_name: 'Nguyễn Văn A',
    guest_phone: '0900000000',
    guest_count: 1,
    checkIn: day(0),
    checkOut: day(2),
    status: 'CONFIRMED',
    roomNumber: null,
    qr_checkout: true,
    qr_status: 'RECEIVED',
    total: 800000,
    subtotal: 800000,
    discount: 0,
    services: [],
    history: [],
    payments: [],
    refunds: [],
  }
  let posted
  await page.route('**/api/v1/**', async (route) => {
    const path = new URL(route.request().url()).pathname.slice('/api/v1'.length)
    const json = (data) => route.fulfill({ json: data })
    if (path === '/me')
      return json({
        user: { id: 99, role: 'RECEPTIONIST', username: 'desk', fullName: 'Lễ tân', verified: true },
      })
    if (path === '/config/public') return json({ emailDelivery: 'email' })
    if (path === '/auth/csrf') return json({ token: 'test' })
    if (path === '/bookings/12') return json(booking)
    if (path === '/bookings/12/checkin-rooms') return json({ items: [{ id: 4, roomNumber: '104' }] })
    if (path === '/bookings/12/checkin-otp') return json({ ok: true, expiresIn: 300 })
    if (path === '/bookings/12/checkin') {
      posted = route.request().postDataJSON()
      booking.status = 'CHECKED_IN'
      booking.roomNumber = '104'
      return json({ ok: true })
    }
    return json({})
  })
  await page.goto('http://127.0.0.1:5177/my-bookings/12')
  await expect(page.getByRole('heading', { name: 'Xác minh nhận phòng' })).toBeVisible()
  await expect(page.getByText('Đơn thường · Phân phòng khi nhận phòng')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Xác minh và check-in' })).toBeDisabled()
  await page.getByRole('button', { name: 'Gửi OTP nhận phòng' }).click()
  await page.getByLabel('Mã đặt phòng khách cung cấp').fill('VNTEST')
  await page.getByLabel('Họ tên người lưu trú chính').fill('Nguyễn Văn A')
  await page.getByLabel('Đã đối chiếu danh tính').check()
  await page.getByLabel('Phòng sẵn sàng toàn kỳ').selectOption('4')
  await page.getByLabel('OTP nhận phòng', { exact: true }).fill('654321')
  await page.getByRole('button', { name: 'Xác minh và check-in' }).click()
  await expect(page.getByText('Đơn thường · Phòng 104')).toBeVisible()
  expect(posted).toEqual({
    bookingCode: 'VNTEST',
    otp: '654321',
    roomId: 4,
    guests: [{ name: 'Nguyễn Văn A', verified: true }],
  })
})
