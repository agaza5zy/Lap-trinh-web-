import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const browser = await chromium.launch({
  ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}),
  headless: true,
  args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'],
})
const base = 'http://127.0.0.1:4175'
const booking = {
  id: 1,
  code: 'VN-PMS-DEMO',
  guest_name: 'Khách thử',
  roomNumber: '121',
  name: 'Đơn thường',
  checkIn: '2026-12-30',
  checkOut: '2026-12-31',
  total: 400000,
  status: 'CONFIRMED',
}
const rooms = [
  {
    id: 21,
    name: 'Đơn thường',
    room_number: '121',
    is_sellable: true,
    operational_status: 'ACTIVE',
    occupancy: 'FREE',
    housekeeping_status: 'DIRTY',
  },
  {
    id: 22,
    name: 'Đơn thường',
    room_number: '122',
    is_sellable: true,
    operational_status: 'ACTIVE',
    occupancy: 'OCCUPIED',
    housekeeping_status: 'CLEAN',
  },
]
for (const width of [1280, 950, 390]) {
  for (const [role, root, username] of [
    ['ADMIN', 'admin', 'admin'],
    ['RECEPTIONIST', 'staff', 'desk'],
    ['HOUSEKEEPING', 'housekeeping', 'clean'],
  ]) {
    const page = await browser.newPage({ viewport: { width, height: 900 } })
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    let status = 'DIRTY',
      requestedStatus = '',
      opened = false
    await page.route('**/api/v1/**', async (route) => {
      const uri = new URL(route.request().url()),
        path = uri.pathname
      let body = {}
      if (path.endsWith('/me'))
        body = { user: { id: 1, role, username, fullName: 'Test', verified: true } }
      else if (path.endsWith('/config/public'))
        body = { authProviders: { google: false }, appMode: 'local', emailDelivery: 'console' }
      else if (path.endsWith('/admin/reports'))
        body = {
          gross: 400000,
          refunded: 0,
          net: 400000,
          bookings: 1,
          occupancy: 20,
          cancellation: 0,
          methods: [{ method: 'BANK_QR', amount: 400000 }],
          channels: [],
          shifts: [],
        }
      else if (path.endsWith('/staff/dashboard')) body = { bookings: [booking], dirty: 1 }
      else if (path.endsWith('/bookings')) {
        requestedStatus = uri.searchParams.get('status') || ''
        body = {
          items: requestedStatus && requestedStatus !== booking.status ? [] : [booking],
          total: requestedStatus && requestedStatus !== booking.status ? 0 : 1,
        }
      } else if (path.endsWith('/room-map') || path.endsWith('/tasks'))
        body = {
          items: rooms.map((r) => (r.id === 21 ? { ...r, housekeeping_status: status } : r)),
          total: 2,
        }
      else if (path.endsWith('/tasks/21')) {
        status = route.request().postDataJSON().status
        body = {}
      } else if (path.endsWith('/shifts/open')) {
        opened = true
        body = {}
      } else if (path.endsWith('/me/shifts'))
        body = {
          items: opened
            ? [
                {
                  id: 1,
                  opening: 1000000,
                  movements: 0,
                  opened_at: '2026-12-30T01:00:00Z',
                  closed_at: null,
                },
              ]
            : [],
          total: opened ? 1 : 0,
        }
      else if (path.endsWith('/auth/csrf')) body = { token: 'demo' }
      else body = { items: [], total: 0 }
      await route.fulfill({ json: body })
    })
    await page.goto(base + '/' + root)
    assert.equal(await page.locator('.banner').count(), 0)
    await page.locator('.pms-content h2').waitFor()
    if (width <= 760) {
      assert.equal(await page.locator('#pms-navigation').isVisible(), false)
      await page.getByRole('button', { name: 'Menu nghiệp vụ' }).click()
    }
    await page.locator('#pms-navigation').waitFor()
    assert.equal(await page.locator('#pms-navigation .active').count(), 1)
    if (role === 'ADMIN') {
      await page.getByText('Thực thu', { exact: true }).waitFor()
      await page.locator('#pms-navigation').getByRole('link', { name: 'Phòng', exact: true }).click()
      await page.getByRole('heading', { name: 'Phòng', exact: true }).waitFor()
      await page.getByText('Chưa có dữ liệu', { exact: true }).waitFor()
    } else if (role === 'RECEPTIONIST') {
      await page.locator('#pms-navigation').getByRole('link', { name: 'Đơn đặt', exact: true }).click()
      await page.getByText(booking.code, { exact: true }).waitFor()
      await page.getByRole('combobox', { name: 'Trạng thái đơn' }).selectOption('CANCELLED')
      await page.getByText('0 đơn phù hợp').waitFor()
      assert.equal(requestedStatus, 'CANCELLED')
      await page.goto(base + '/staff/shift')
      await page.locator('input[name=amount]').fill('1000000')
      await page.locator('input[name=note]').fill('Kiểm thử')
      await page.getByRole('button', { name: 'Mở ca', exact: true }).click()
      await page.getByText('Tiền mặt dự kiến', { exact: true }).waitFor()
    } else {
      if (width <= 760) await page.getByRole('button', { name: 'Menu nghiệp vụ' }).click()
      await page.getByRole('combobox', { name: 'Trạng thái vệ sinh' }).selectOption('DIRTY')
      await page.getByRole('heading', { name: 'Phòng 121' }).waitFor()
      assert.equal(await page.getByRole('heading', { name: 'Phòng 122' }).count(), 0)
      await page.getByRole('button', { name: 'Đang dọn', exact: true }).click()
      await page.getByText('Không có phòng khớp bộ lọc.').waitFor()
      assert.equal(status, 'CLEANING')
    }
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false)
    assert.deepEqual(errors, [])
    console.log('PASS', role, width)
    await page.close()
  }
}
await browser.close()
