import { chromium } from 'playwright'
import QRCode from 'qrcode'
const browser = await chromium.launch({
  ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}),
  headless: true,
  args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'],
})
const qr = await QRCode.toDataURL('VNHotel-DEMO:BANK_QR:TEST')
const future = new Date(Date.now() + 900000).toISOString()
const user = { id: 1, username: 'guest', fullName: 'Khách thử', role: 'CUSTOMER', verified: true }
const config = {
  authProviders: { google: false },
  appMode: 'local',
  emailDelivery: 'console',
  emailRegistrationAvailable: true,
}
const p = {
  id: 3,
  bookingId: 5,
  code: 'VN-DEMO-5',
  reference: 'DEMO-TEST',
  status: 'PENDING',
  bookingStatus: 'PENDING_PAYMENT',
  method: 'BANK_QR',
  amount: 400000,
  expiresAt: future,
  qr,
}
const rooms = [
  ['SGL_STD', 'Đơn thường', 1, 110, 400000],
  ['SGL_DLX', 'Đơn cao cấp', 1, 50, 600000],
  ['DBL_STD', 'Đôi thường', 2, 150, 800000],
  ['DBL_DLX', 'Đôi cao cấp', 2, 70, 1200000],
].map(([code, name, capacity, availableCount, total], i) => ({
  id: i + 1,
  name,
  capacity,
  amenities: ['Wi-Fi', 'TV', 'Điều hòa'],
  image: '/rooms/' + code + '.svg',
  availableCount,
  total,
  nightly: [{ date: '2026-12-31', price: total }],
}))
for (const width of [1280, 390]) {
  const page = await browser.newPage({ viewport: { width, height: 900 } })
  const errors = []
  page.on('pageerror', (err) => errors.push(err.message))
  let current = { ...p }
  await page.route('**/api/v1/**', async (route) => {
    const path = new URL(route.request().url()).pathname
    let value = {}
    if (path.endsWith('/me')) value = { user }
    else if (path.endsWith('/config/public')) value = config
    else if (path.endsWith('/availability')) value = { items: rooms }
    else if (path.endsWith('/services'))
      value = {
        items: [
          { id: 1, name: 'Ăn sáng', price: 100000 },
          { id: 2, name: 'Spa thư giãn', price: 350000 },
        ],
      }
    else if (path.endsWith('/auth/csrf')) value = { token: 'demo-test' }
    else if (path.endsWith('/action')) {
      const s = route.request().postDataJSON().scenario
      current = {
        ...current,
        status: s === 'SUCCESS' ? 'SUCCEEDED' : 'FAILED',
        bookingStatus: s === 'SUCCESS' ? 'CONFIRMED' : 'PENDING_PAYMENT',
      }
      value = current
    } else if (path.endsWith('/payments/3')) value = current
    await route.fulfill({ json: value })
  })
  await page.goto('http://127.0.0.1:4175/')
  await page.locator('.experience-note').waitFor()
  if (await page.locator('.banner').count()) throw Error('Legacy header banner is present')
  await page.getByText('Đơn thường', { exact: true }).waitFor()
  await page.getByText('Đôi cao cấp', { exact: true }).waitFor()
  await page.waitForFunction(() =>
    Array.from(document.querySelectorAll('.room img')).every(
      (img) => img.complete && img.naturalWidth > 0,
    ),
  )
  await page.getByText('Spa thư giãn', { exact: true }).waitFor()
  const image = await page
    .locator('.room img')
    .evaluateAll((els) => els.every((el) => el.complete && el.naturalWidth > 0))
  if (!image) throw Error('Room image failed')
  if (process.env.SCREENSHOT_DIR)
    await page.screenshot({
      path: process.env.SCREENSHOT_DIR + '/vnhotel-home-' + width + '.png',
      fullPage: true,
    })
  for (const method of ['BANK_QR', 'MOMO', 'VNPAY']) {
    current = { ...p, method }
    await page.goto('http://127.0.0.1:4175/payment/result?id=3')
    await page.locator('.qr').waitFor()
    await page.getByText('DEMO · KHÔNG CÓ GIÁ TRỊ THANH TOÁN', { exact: true }).waitFor()
    if (process.env.SCREENSHOT_DIR && method === 'BANK_QR')
      await page.screenshot({
        path: process.env.SCREENSHOT_DIR + '/vnhotel-pending-' + width + '.png',
        fullPage: true,
      })
    if (method === 'VNPAY')
      await page.locator('.payment-main select').selectOption({ label: 'Ngân hàng A (demo)' })
    await page.getByRole('button', { name: 'Mô phỏng thành công', exact: true }).click()
    await page.getByRole('heading', { name: 'Thanh toán mô phỏng thành công' }).waitFor()
    if (process.env.SCREENSHOT_DIR && method === 'BANK_QR')
      await page.screenshot({
        path: process.env.SCREENSHOT_DIR + '/vnhotel-pay-' + width + '.png',
        fullPage: true,
      })
  }
  current = { ...p }
  await page.goto('http://127.0.0.1:4175/payment/result?id=3')
  await page.locator('.simulation-controls summary').click()
  await page.getByRole('button', { name: 'Mô phỏng thất bại', exact: true }).click()
  await page.getByRole('heading', { name: 'Thanh toán không thành công' }).waitFor()
  if (errors.length) throw Error(errors.join('; '))
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)
  if (overflow) throw Error('Viewport overflow at ' + width)
  console.log('PASS mocked UI: ' + width + 'px; homepage, photos, 3 payment channels, success, failure')
  await page.close()
}
await browser.close()
