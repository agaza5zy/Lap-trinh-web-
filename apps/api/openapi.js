import './src/app.js'
import { routes } from './src/services/core.js'
import { z } from 'zod'
import { stringify } from 'yaml'
import fs from 'node:fs'
const doc = {
  openapi: '3.1.0',
  info: {
    title: 'VNHotel · API đặt phòng và đối soát QR',
    version: '3.5.0',
    description:
      'Dữ liệu học tập, VNĐ. Phiên cookie HttpOnly. Lấy token tại GET /auth/csrf trước khi ghi. Thời gian UTC, ngày ở theo giờ Việt Nam.',
  },
  servers: [{ url: '/api/v1' }],
  paths: {},
  components: {
    securitySchemes: { session: { type: 'apiKey', in: 'cookie', name: 'sid' } },
    schemas: {
      Error: {
        type: 'object',
        properties: {
          error: {
            type: 'object',
            properties: {
              code: { type: 'string' },
              message: { type: 'string' },
              fields: { type: 'array', items: { type: 'string' } },
              requestId: { type: 'string' },
            },
          },
        },
      },
    },
  },
}
const response = {
  id: 'integer',
  code: 'string',
  status: 'string',
  total: 'integer',
  expiresAt: 'string',
  checkIn: 'string',
  checkOut: 'string',
  roomTypeId: 'integer',
  roomNumber: 'string',
  paid: 'integer',
}
const payment = {
  paymentId: 'integer',
  status: 'string',
  payUrl: 'string',
  amount: 'integer',
  isSimulated: 'boolean',
  reference: 'string',
  method: 'string',
  currency: 'string',
}
const structures = {
  '/me/link-google': { url: 'string' },
  '/me/export': {
    generatedAt: 'string',
    currency: 'string',
    simulated: 'boolean',
    profile: 'array',
    consents: 'array',
    bookings: 'array',
    payments: 'array',
    refunds: 'array',
    reviews: 'array',
  },
  '/me/privacy-requests': { items: 'array' },
  '/auth/csrf': { token: 'string' },
  '/auth/login': { user: 'object' },
  '/auth/register': { userId: 'integer', verificationRequired: 'boolean' },
  '/auth/verify-otp': { resetToken: 'string' },
  '/me': { user: 'object' },
  '/config/public': {
    appMode: 'string',
    paymentOptions: 'array',
    authProviders: 'object',
    emailRegistrationAvailable: 'boolean',
    emailDelivery: 'string',
  },
  '/bookings/:id': { ...response, review: ['object', 'null'] },
  '/bookings/:id/payments': payment,
  '/payments/:id': { ...payment, bookingStatus: 'string' },
  '/demo/payments/:id/action': payment,
  '/quotes': {
    roomTypeId: 'integer',
    nightly: 'array',
    policyVersion: 'integer',
    total: 'integer',
    discount: 'integer',
  },
  '/rooms/:id/calendar': { days: 'array' },
  '/bookings/:id/cancel-preview': { percent: 'integer', refundAmount: 'integer', deadline: 'string' },
  '/admin/reports': {
    gross: 'integer',
    refunded: 'integer',
    net: 'integer',
    occupancy: 'number',
    bookings: 'integer',
    methods: 'array',
  },
}
const extra = [
  '/health/live',
  '/health/ready',
  '/auth/csrf',
  '/config/public',
  '/auth/google/start',
  '/auth/google/callback',
  '/media/:file',
].map((path) => ({ method: 'get', path, status: path.includes('google') ? 302 : 200 }))
extra.push({ method: 'post', path: '/admin/room-types/:id/images', status: 201, roles: ['ADMIN'] })
if (!routes.some((r) => r.path === '/me/link-google'))
  extra.push({
    method: 'post',
    path: '/me/link-google',
    roles: ['CUSTOMER'],
    status: 200,
    schema: z.strictObject({ password: z.string().max(256) }),
  })
for (const { path, method, status, schema, roles } of [...routes, ...extra]) {
  const url = path.replace(/:(\w+)/g, '{$1}')
  const params = [...path.matchAll(/:(\w+)/g)].map(([, name]) => ({
    name,
    in: 'path',
    required: true,
    schema: { type: name === 'file' ? 'string' : 'integer' },
  }))
  const op = {
    tags: [path.split('/')[1]],
    summary: method.toUpperCase() + ' ' + url,
    description: roles
      ? 'Quyền ' + roles.join(', ') + '. Khách chỉ thao tác trên dữ liệu của mình.'
      : 'Công khai hoặc theo cấu hình.',
    parameters: params,
    responses: {},
  }
  if (roles) op.security = [{ session: [] }]
  if (method !== 'get') {
    params.push({ in: 'header', name: 'X-CSRF-Token', required: true, schema: { type: 'string' } })
    if (
      /\/(bookings|payments|cash-payments|refunds|change)$/.test(path) ||
      path === '/bookings/:id/services'
    )
      params.push({
        in: 'header',
        name: 'Idempotency-Key',
        required: true,
        schema: { type: 'string', minLength: 8, maxLength: 64 },
      })
  }
  if (schema) {
    const json = z.toJSONSchema(schema, { io: 'input', unrepresentable: 'any' })
    delete json.$schema
    if (method === 'get') {
      for (const [name, s] of Object.entries(json.properties || {}))
        params.push({ in: 'query', name, required: json.required?.includes(name) || false, schema: s })
    } else op.requestBody = { required: true, content: { 'application/json': { schema: json } } }
  }
  if (path.endsWith('/images'))
    op.requestBody = {
      required: true,
      content: Object.fromEntries(
        ['jpeg', 'png', 'webp'].map((x) => [
          'image/' + x,
          { schema: { type: 'string', format: 'binary' } },
        ]),
      ),
    }
  const list =
    method === 'get' &&
    (/^\/(rooms|bookings|availability|services|housekeeping\/tasks|staff\/room-map|me\/shifts)$/.test(
      path,
    ) ||
      (path.startsWith('/admin/') && !path.includes('reports') && !path.endsWith('settings')))
  const shape = list
    ? { items: 'array', page: 'integer', pageSize: 'integer', total: 'integer' }
    : path === '/bookings'
      ? response
      : structures[path] || {}
  const out = {
    type: 'object',
    properties: Object.fromEntries(
      Object.entries(shape).map(([k, type]) => [
        k,
        type === 'array' ? { type, items: { type: 'object' } } : { type },
      ]),
    ),
  }
  op.responses[status] = { description: 'Thành công' }
  if (status !== 204 && status !== 302)
    op.responses[status].content =
      path === '/admin/reports/export' || path.includes('/media/')
        ? {
            [path.includes('/media/')
              ? 'image/*'
              : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet']: {
              schema: { type: 'string', format: 'binary' },
            },
          }
        : { 'application/json': { schema: out } }
  op.responses.default = {
    description: 'Lỗi kiểm tra dữ liệu, xác thực, quyền, xung đột, giới hạn hoặc dịch vụ',
    content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } },
  }
  for (const [code, message] of Object.entries({
    400: 'Dữ liệu không hợp lệ',
    401: 'Cần đăng nhập',
    403: 'Thiếu quyền, CSRF hoặc cần xác thực lại',
    404: 'Không tìm thấy',
    409: 'Xung đột trạng thái',
    429: 'Vượt giới hạn yêu cầu',
  }))
    op.responses[code] = { ...op.responses.default, description: message }
  doc.paths[url] ??= {}
  doc.paths[url][method] = op
}
fs.writeFileSync(
  new URL('./openapi.yaml', import.meta.url),
  stringify(doc, { aliasDuplicateObjects: false }),
)
console.log(routes.length + extra.length, 'operations')
