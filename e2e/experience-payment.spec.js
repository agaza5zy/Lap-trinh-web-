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

async function setup(
  page,
  {
    method = 'BANK_QR',
    enabled = true,
    existing,
    status = 'PENDING',
    direct = false,
    order = false,
    forbidden = false,
  } = {},
) {
  let row = existing
  const created = []
  const forbiddenCalls = []
  await page.route('**/api/v1/**', async (route) => {
    const path = new URL(route.request().url()).pathname.slice('/api/v1'.length)
    const json = (data) => route.fulfill({ json: data })
    if (
      path.startsWith('/demo/') ||
      (path.endsWith('/payments') && route.request().method() === 'POST')
    ) {
      forbiddenCalls.push(path)
      return route.fulfill({ status: 500, json: {} })
    }
    if (path === '/bookings/7') {
      if (forbidden)
        return route.fulfill({
          status: 403,
          json: { error: { message: 'Không có quyền truy cập đơn' } },
        })
      return json({
        id: 7,
        code: 'VNTEST',
        status: 'PENDING_PAYMENT',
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
        paymentOptions: [{ method: 'BANK_QR' }, { method: 'MOMO' }, { method: 'VNPAY' }],
      })
    }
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
  await page.goto(
    'http://127.0.0.1:5176' +
      (order ? '/my-bookings/7' : direct ? '/payment/result?booking=7' : '/payment/result?id=1'),
  )
  return { created, forbiddenCalls }
}
for (const [method, expected] of [
  ['BANK_QR', 'BIDV'],
  ['MOMO', 'MOMO'],
]) {
  test(method + ': only show recipient QR after consent, linked to booking', async ({ page }) => {
    const { created, forbiddenCalls } = await setup(page, { method, direct: method === 'BANK_QR' })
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
    await expect(page.locator('.payment-amount')).toHaveText('5.000 ₫')
    await expect(page.getByText('800.000 ₫')).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Mô phỏng thành công' })).toHaveCount(0)
    expect(created).toHaveLength(1)
    expect(created[0]).toMatchObject({ method: expected, bookingId: 7, consent: true })
    page.once('dialog', (dialog) => dialog.accept())
    await page.getByRole('button', { name: 'Tôi đã chuyển khoản' }).click()
    await expect(page.getByText('Đã báo chuyển khoản – chờ Admin')).toBeVisible()
    await expect(page.locator('img[src*="/experience/qr/"]')).toHaveCount(0)
    expect(forbiddenCalls).toEqual([])
  })
}
test('disabled experience offers neither QR nor simulated payment', async ({ page }) => {
  await setup(page, { enabled: false })
  await expect(page.getByText('Chức năng chuyển khoản hiện đang tắt. Không chuyển tiền.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Mô phỏng thành công' })).toHaveCount(0)
  await expect(page.locator('img[src*="/experience/qr/"]')).toHaveCount(0)
})
test('existing token for another booking cannot show its QR here', async ({ page }) => {
  await setup(page, { existing: { code: 'OTHER', booking_id: 8, method: 'BIDV', status: 'CREATED' } })
  await page.getByRole('button', { name: 'Kiểm tra lượt trải nghiệm đã tạo' }).click()
  await expect(page.getByRole('link', { name: 'Xem và xử lý lượt trải nghiệm trước' })).toBeVisible()
  await expect(page.locator('img[src*="/experience/qr/"]')).toHaveCount(0)
})
test('legacy VNPAY shows only BIDV/MoMo to customer', async ({ page }) => {
  await setup(page, { method: 'VNPAY' })
  await expect(page.getByLabel('Phương thức chuyển khoản').locator('option')).toHaveCount(2)
  await expect(page.getByText('Thanh toán phòng mô phỏng')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Mô phỏng thành công' })).toHaveCount(0)
})
test('customer order opens real experience directly without mock payment creation', async ({ page }) => {
  const { forbiddenCalls } = await setup(page, { order: true })
  await expect(page.getByText('Giá phòng tham khảo (không thu)')).toBeVisible()
  await page.getByRole('link', { name: 'Chuyển khoản / kiểm tra trạng thái' }).click()
  await expect(page).toHaveURL(/payment\/result\?booking=7/)
  await expect(page.getByLabel('Phương thức chuyển khoản')).toBeVisible()
  expect(forbiddenCalls).toEqual([])
})
test('unauthorized order does not expose QR checkout', async ({ page }) => {
  await setup(page, { direct: true, forbidden: true })
  await expect(page.getByText('Không có quyền truy cập đơn')).toBeVisible()
  await expect(page.getByLabel('Phương thức chuyển khoản')).toHaveCount(0)
})
for (const [status, label] of [
  ['RECEIVED', 'Admin đã xác nhận nhận tiền'],
  ['REFUNDED', 'Admin đã ghi nhận hoàn tiền'],
]) {
  test('already reported transfer displays actual reconciliation: ' + status, async ({ page }) => {
    await setup(page, {
      direct: true,
      existing: { code: 'VNH-TEST', booking_id: 7, method: 'BIDV', amount: 5000, status },
    })
    await page.getByRole('button', { name: 'Kiểm tra lượt trải nghiệm đã tạo' }).click()
    await expect(page.getByText(label)).toBeVisible()
    await expect(page.locator('img[src*="/experience/qr/"]')).toHaveCount(0)
  })
}
