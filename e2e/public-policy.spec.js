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
const go = (page, path) => page.goto('http://127.0.0.1:5177' + path)
async function mock(page, policy = { checkIn: 14, checkOut: 12, full: 72, half: 24, noShow: 6 }) {
  await page.route('**/api/v1/**', async (route) => {
    const path = new URL(route.request().url()).pathname.slice('/api/v1'.length)
    const json = (data) => route.fulfill({ json: data })
    if (path === '/me') return json({ user: null })
    if (path === '/config/public') return json({})
    if (path === '/services') return json({ items: [{ id: 1, name: 'Dịch vụ phòng', price: 80000 }] })
    if (path === '/availability')
      return json({
        items: [
          {
            id: 1,
            name: 'Phòng đơn',
            image: '/rooms/SGL_STD.svg',
            capacity: 1,
            availableCount: 110,
            amenities: ['Wi-Fi'],
            nightly: [{ date: '2027-01-01', price: 650000 }],
            total: 650000,
            policy,
          },
        ],
      })
    return json({})
  })
}
test('homepage preserves services and price, with concise footer disclosure', async ({ page }) => {
  await mock(page)
  await go(page, '/')
  await expect(page.getByRole('heading', { name: 'Dịch vụ tại VNHotel' })).toBeVisible()
  await expect(page.getByText('80.000 ₫')).toBeVisible()
  await expect(page.getByText('650.000 ₫')).toBeVisible()
  await expect(page.locator('main')).not.toContainText('Website đồ án')
  await expect(page.locator('main')).not.toContainText('Ảnh minh họa bằng AI')
  await expect(page.locator('footer')).toContainText('Chưa cung cấp lưu trú')
})
test('policy renders current API values and distinguishes actual test transfer', async ({ page }) => {
  await mock(page, { checkIn: 15, checkOut: 11, full: 96, half: 48, noShow: 7 })
  await go(page, '/policy')
  await expect(page.getByText('Từ 15:00')).toBeVisible()
  await expect(page.getByText('Trước 11:00')).toBeVisible()
  await expect(page.getByText('Trước ít nhất 96 giờ')).toBeVisible()
  await expect(page.getByText('Từ 48 đến dưới 96 giờ')).toBeVisible()
  await expect(page.getByText('Không đến trước 7:00 hôm sau')).toBeVisible()
  await expect(page.getByText('Hoàn 50%')).toBeVisible()
  await expect(page.getByText(/Khoản chuyển thử QR 5.000 ₫ là tiền thật/)).toBeVisible()
})
test('mobile policy fits viewport, legal pages remain distinct', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await mock(page)
  await go(page, '/policy')
  await expect(page.getByRole('heading', { name: 'Giờ nhận và trả phòng' })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
  await go(page, '/terms')
  await expect(page.getByRole('heading', { name: 'Giới thiệu VNHotel' })).toBeVisible()
  await expect(page.getByText(/Hình ảnh khách sạn và phòng được tạo bằng AI/)).toBeVisible()
  await go(page, '/privacy')
  await expect(page.getByRole('heading', { name: 'Quản lý dữ liệu cá nhân' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Giờ nhận và trả phòng' })).toHaveCount(0)
})
