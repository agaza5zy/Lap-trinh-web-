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

async function setup(page, { method = 'BANK_QR', enabled = true, existing, status = 'PENDING' } = {}) {
  let row = existing
  const created = []
  await page.route('**/api/v1/**', async (route) => {
    const path = new URL(route.request().url()).pathname.slice('/api/v1'.length)
    const json = (data) => route.fulfill({ json: data })
    if (path === '/me') return json({ user: { id: 1, username: 'test', role: 'CUSTOMER' } })
    if (path === '/config/public') return json({})
    if (path === '/auth/csrf') return json({ token: 'test-token' })
    if (path === '/payments/1')
      return json({
        bookingId: 7,
        method,
        status,
        bookingStatus: 'PENDING_PAYMENT',
        amount: 800000,
        code: 'VNTEST',
        reference: 'DEMO',
        expiresAt: new Date(Date.now() + 900000).toISOString(),
        qr: 'data:image/png;base64,DEMO',
      })
    if (path === '/experience/config') return json({ enabled, amount: 5000 })
    if (path === '/experience/create') {
      const body = route.request().postDataJSON()
      created.push(body)
      row = {
        code: 'VNH-TEST',
        booking_id: body.bookingId,
        method: body.method,
        amount: 5000,
        status: 'CREATED',
      }
      return json(row)
    }
    if (path === '/experience/status') return json(row)
    if (path === '/experience/report') {
      row.status = 'REPORTED'
      return json(row)
    }
    if (path.startsWith('/experience/qr/'))
      return route.fulfill({
        contentType: 'image/png',
        body: Buffer.from(
          'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jJ3sAAAAASUVORK5CYII=',
          'base64',
        ),
      })
    return route.fulfill({ status: 404, json: {} })
  })
  if (existing)
    await page.addInitScript(() => localStorage.setItem('vnhotel-experience-token', 'a'.repeat(64)))
  await page.goto('http://127.0.0.1:5176/payment/result?id=1')
  return created
}
for (const [method, expected] of [
  ['BANK_QR', 'BIDV'],
  ['MOMO', 'MOMO'],
]) {
  test(method + ': only show recipient QR after consent, linked to booking', async ({ page }) => {
    const created = await setup(page, { method })
    const create = page.getByRole('button', { name: /Hiển thị QR nhận tiền thật/ })
    await expect(create).toBeDisabled()
    await expect(page.locator('img[src*="/experience/qr/"]')).toHaveCount(0)
    await expect(page.getByLabel('Phương thức chuyển khoản')).toHaveValue(expected)
    await page.getByRole('checkbox').check()
    await create.click()
    await expect(page.locator('img[src*="/experience/qr/"]')).toHaveAttribute(
      'src',
      '/api/v1/experience/qr/' + expected,
    )
    await expect(page.getByText('THÂN NGỌC HẢI').first()).toBeVisible()
    await expect(page.getByText('Tổng giá phòng mô phỏng')).toBeVisible()
    expect(created).toHaveLength(1)
    expect(created[0]).toMatchObject({ method: expected, bookingId: 7, consent: true })
    page.once('dialog', (dialog) => dialog.accept())
    await page.getByRole('button', { name: 'Tôi đã chuyển khoản' }).click()
    await expect(page.getByText('Đã báo chuyển khoản – chờ Admin')).toBeVisible()
    await expect(page.locator('img[src*="/experience/qr/"]')).toHaveCount(0)
  })
}
test('disabled experience keeps free simulation available', async ({ page }) => {
  await setup(page, { enabled: false })
  await expect(page.getByText('Chức năng chuyển khoản hiện đang tắt. Không chuyển tiền.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Mô phỏng thành công' })).toBeEnabled()
  await expect(page.locator('img[src*="/experience/qr/"]')).toHaveCount(0)
})
test('existing token for another booking cannot show its QR here', async ({ page }) => {
  await setup(page, { existing: { code: 'OTHER', booking_id: 8, method: 'BIDV', status: 'CREATED' } })
  await page.getByRole('button', { name: 'Kiểm tra lượt trải nghiệm đã tạo' }).click()
  await expect(page.getByRole('link', { name: 'Xem và xử lý lượt trải nghiệm trước' })).toBeVisible()
  await expect(page.locator('img[src*="/experience/qr/"]')).toHaveCount(0)
})
test('VNPAY remains simulated', async ({ page }) => {
  await setup(page, { method: 'VNPAY' })
  await expect(page.getByText('Thanh toán phòng mô phỏng')).toBeVisible()
  await expect(page.locator('img[src*="/experience/qr/"]')).toHaveCount(0)
  await expect(page.getByRole('button', { name: /Hiển thị QR nhận tiền thật/ })).toHaveCount(0)
})
