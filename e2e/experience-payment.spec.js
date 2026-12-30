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
    preview: { host: '127.0.0.1', port: 5176, strictPort: true },
  })
})
test.afterAll(async () => {
  await web?.close()
})
async function setup(page, { enabled = true, legacy = false, forbidden = false } = {}) {
  let row = null,
    bookingStatus = 'PENDING_PAYMENT'
  const actions = []
  const expiry = new Date(Date.now() + 900000).toISOString()
  await page.route('**/api/v1/**', async (route) => {
    const path = new URL(route.request().url()).pathname.slice('/api/v1'.length)
    const json = (data) => route.fulfill({ json: data })
    if (path === '/me') return json({ user: { id: 1, username: 'test', role: 'CUSTOMER' } })
    if (path === '/config/public') return json({})
    if (path === '/auth/csrf') return json({ token: 'test' })
    if (path === '/bookings/7') {
      if (forbidden)
        return route.fulfill({ status: 404, json: { error: { message: 'Không tìm thấy đơn' } } })
      return json({
        id: 7,
        code: 'VNTEST',
        qr_checkout: !legacy,
        qr_status: row?.status,
        status: bookingStatus,
        name: 'Standard',
        roomNumber: '101',
        guest_count: 1,
        guest_name: 'Test',
        guest_phone: '0900000000',
        checkIn: '2027-01-01',
        checkOut: '2027-01-02',
        subtotal: 800000,
        total: 800000,
        discount: 0,
        paid: 0,
        services: [],
        history: [],
        payments: [],
        refunds: [],
        expiresAt: expiry,
      })
    }
    if (path === '/payments/1')
      return json({ bookingId: 7, amount: 800000, status: 'SUCCEEDED', code: 'VNOLD' })
    const checkout = () => ({
      bookingId: 7,
      bookingStatus,
      code: 'VNTEST',
      amount: 5000,
      enabled,
      expiresAt: expiry,
      transfer: row,
      canStart: enabled && !row,
      canShowQR: enabled && row?.status === 'CREATED',
    })
    if (path === '/bookings/7/qr-payment') {
      if (route.request().method() === 'POST') {
        actions.push(route.request().postDataJSON())
        row = { id: 1, code: 'VNH123', method: actions.at(-1).method, amount: 5000, status: 'CREATED' }
      }
      return json(checkout())
    }
    if (path === '/bookings/7/qr-report') {
      row.status = 'REPORTED'
      return json(checkout())
    }
    if (path === '/bookings/7/qr-image')
      return route.fulfill({
        contentType: 'image/png',
        body: Buffer.from(
          'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aX1sAAAAASUVORK5CYII=',
          'base64',
        ),
      })
    if (path.startsWith('/demo') || path === '/experience/create')
      throw Error('Forbidden mock/standalone flow')
    return json({})
  })
  return {
    actions,
    receive: () => {
      row.status = 'RECEIVED'
      bookingStatus = 'CONFIRMED'
    },
  }
}
const go = (p, path) => p.goto('http://127.0.0.1:5176' + path)
test('real booking QR, consent, reload and report versus admin receipt', async ({ page }) => {
  const s = await setup(page)
  await go(page, '/payment/result?booking=7')
  await expect(page.locator('.payment-amount')).toHaveText('5.000 ₫')
  await expect(page.getByRole('button', { name: 'Hiển thị QR thanh toán' })).toBeDisabled()
  await page.locator('select').selectOption('MOMO')
  await page.getByRole('checkbox').check()
  await page.getByRole('button', { name: 'Hiển thị QR thanh toán' }).click()
  await expect(page.getByAltText('QR nhận tiền thật Ví MoMo')).toBeVisible()
  expect(s.actions).toEqual([{ method: 'MOMO', consent: true }])
  await page.reload()
  await expect(page.getByAltText('QR nhận tiền thật Ví MoMo')).toBeVisible()
  page.on('dialog', (d) => d.accept())
  await page.getByRole('button', { name: 'Tôi đã chuyển khoản' }).click()
  await expect(page.getByText('Chờ Admin đối soát', { exact: true })).toBeVisible()
  await expect(page.getByAltText('QR nhận tiền thật Ví MoMo')).toHaveCount(0)
  s.receive()
  await page.getByRole('button', { name: 'Cập nhật trạng thái' }).click()
  await expect(page.getByText('Admin đã nhận 5.000 ₫ và xác nhận đơn đồ án.')).toBeVisible()
})
test('disabled and forbidden QR are not exposed', async ({ page }) => {
  await setup(page, { enabled: false })
  await go(page, '/payment/result?booking=7')
  await expect(page.getByText('Đang tạm dừng nhận chuyển khoản mới.', { exact: false })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Hiển thị QR thanh toán' })).toHaveCount(0)
})
test('old payment route does not show real QR or mock controls', async ({ page }) => {
  await setup(page, { legacy: true })
  await go(page, '/payment/result?id=1')
  await expect(page.getByText('Đơn / giao dịch lịch sử')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Mô phỏng thành công' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Hiển thị QR thanh toán' })).toHaveCount(0)
})
test('other user cannot see checkout', async ({ page }) => {
  await setup(page, { forbidden: true })
  await go(page, '/payment/result?booking=7')
  await expect(page.getByText('Không tìm thấy đơn')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Hiển thị QR thanh toán' })).toHaveCount(0)
})
