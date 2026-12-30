import * as queriesSQL from '../repositories/admin.js'
import { captureCapacity, reconcile, alertSources } from '../repositories/operations.js'
import { fresh } from './security.js'
import { z } from 'zod'
import argon2 from 'argon2'
import { q, transaction } from '../repositories/sql.js'
import { endpoint, id, name, email, phone, money, audit, check, reason, list, day, all } from './core.js'
import { lock, expire, paging, policy } from './inventory.js'
import { roomSQL } from './staff.js'
const adminRole = ['ADMIN']
const flag = z.boolean().transform(Number)
const date = z.iso.date()
const role = z.enum(all)
const types = {
  name,
  capacity: id.max(20),
  base_price: money.max(100000000).positive(),
  description: z.string().max(1500),
  amenities: z
    .array(name)
    .max(15)
    .transform((x) => JSON.stringify(x)),
  is_active: flag,
}
const rules = {
  room_type_id: id,
  start_date: date,
  end_date: date,
  kind: z.enum(['WEEKEND', 'HOLIDAY']),
  price: money.max(100000000).positive(),
  is_active: flag,
}
const hotel = {
  hotelName: name.default('VNHotel'),
  BANK_QR: z.boolean().default(true),
  MOMO: z.boolean().default(true),
  VNPAY: z.boolean().default(true),
  allowEarly: z.boolean().default(true),
  allowLate: z.boolean().default(true),
  checkIn: z.number().int().min(0).max(23),
  checkOut: z.number().int().min(0).max(23),
  noShow: z.number().int().min(0).max(23),
  full: id.max(720),
  half: id.max(720),
  weekend: money.max(100),
  holiday: money.max(100),
}
const directory = queriesSQL.directory
const queries = {
  alerts: queriesSQL.alerts,
  transfers: queriesSQL.transfers,
  'room-types': queriesSQL.roomTypes,
  rooms: roomSQL + ' order by r.floor,r.id',
  'price-rules': queriesSQL.priceRules,
  services: queriesSQL.services,
  vouchers: queriesSQL.vouchers,
  blocks: queriesSQL.blocks,
  staff: directory + queriesSQL.staffOnly,
  customers: directory + queriesSQL.customerOnly,
  payments: queriesSQL.payments,
  refunds: queriesSQL.refunds,
  audit: queriesSQL.audit,
  reviews: queriesSQL.reviews,
  'staff-room-assignments': queriesSQL.assignments,
  shifts: queriesSQL.shifts,
  privacy: queriesSQL.privacy,
  outbox: queriesSQL.outbox,
}
export function admin(api) {
  for (const [path, sql] of Object.entries(queries)) {
    endpoint(
      api,
      'get',
      '/admin/' + path,
      adminRole,
      z.object({ ...paging, search: z.string().max(100).default('') }),
      async (r, d) =>
        list(
          (await q(sql, path === 'rooms' ? { today: day() } : {})).filter(
            (row) =>
              !d.search ||
              Object.values(row).some((v) => String(v).toLowerCase().includes(d.search.toLowerCase())),
          ),
          d.page,
          d.pageSize,
        ),
    )
  }
  const save = (path, fields, fn, method = 'post') =>
    endpoint(api, method, '/admin/' + path, adminRole, z.strictObject(fields), async (r, d) =>
      transaction(async (run) => {
        if (['staff', 'staff/:id', 'privacy/:id', 'settings'].includes(path)) await fresh(run, r)
        await expire(run)
        const result = await fn(run, d, r)
        if (['rooms', 'rooms/:id', 'room-types/:id'].includes(path))
          await run(captureCapacity, { actor: r.user.id })
        await audit(run, r, 'admin/' + path, r.item || result?.id)
        return result
      }),
    )
  save('reconcile', {}, async (run) => {
    await reconcile(run)
    return (await run(queriesSQL.countOpenAlerts))[0]
  })
  save(
    'alerts/:id',
    { reason },
    async (run, d, r) => {
      const [alert] = await run(queriesSQL.alertById, { id: r.item })
      check(alert)
      const current = await run(
        queriesSQL.selectActiveAlert + alertSources + ') x where x.kind=@kind and x.target_id=@target',
        { kind: alert.kind, target: alert.target_id },
      )
      check(!current.length, 409, 'UNRESOLVED', 'Cần xử lý nguyên nhân trước khi đóng cảnh báo')
      await run(queriesSQL.resolveAlert, { id: r.item, actor: r.user.id, reason: d.reason })
    },
    'patch',
  )
  save(
    'outbox/:id',
    {},
    async (run, d, r) => {
      const rows = await run(queriesSQL.retryMail, { id: r.item })
      check(rows.length)
    },
    'patch',
  )
  endpoint(api, 'get', '/admin/settings', adminRole, null, () => policy(q))
  save(
    'settings',
    { ...hotel, version: id },
    async (run, d, r) => {
      check(d.BANK_QR || d.MOMO || d.VNPAY, 422, 'METHOD', 'Cần ít nhất một kênh thanh toán mô phỏng')
      check(d.full > d.half && d.checkIn > d.checkOut)
      const old = await policy(run)
      check(d.version === old.version, 409, 'VERSION', 'Cấu hình vừa thay đổi')
      const v = d.version
      delete d.version
      await run(queriesSQL.savePolicy, {
        actor: r.user.id,
        old: JSON.stringify(old),
        value: JSON.stringify(d),
        v,
      })
    },
    'patch',
  )
  save(
    'staff',
    {
      username: z
        .string()
        .trim()
        .regex(/^\w{4,30}$/)
        .toLowerCase(),
      email,
      full_name: name,
      phone,
      role: z.enum(['RECEPTIONIST', 'HOUSEKEEPING', 'ADMIN']),
      password: z.string().min(12).max(256),
    },
    async (run, d) => {
      const digest = await argon2.hash(d.password)
      delete d.password
      check(
        !(
          await run(queriesSQL.duplicateStaff, {
            username: d.username,
            email: d.email,
          })
        ).length,
        409,
        'DUPLICATE',
        'Tên hoặc email đã tồn tại',
      )
      const [u] = await run(queriesSQL.createStaff, { ...d, digest })
      return u
    },
  )
  save(
    'staff/:id',
    { role, status: z.enum(['ACTIVE', 'LOCKED']) },
    async (run, d, r) => {
      check(r.item !== r.user.id, 403, 'FORBIDDEN', 'Không tự đổi quyền')
      const [u] = await run(directory + queriesSQL.byUserId, { id: r.item })
      check(u && (d.role === 'CUSTOMER') === (u.role === 'CUSTOMER'))
      if (u.role === 'ADMIN' && (d.role !== 'ADMIN' || d.status === 'LOCKED'))
        check(
          (
            await run(directory + queriesSQL.otherAdmins, {
              id: r.item,
            })
          ).length,
        )
      await run(queriesSQL.changeAccess, { id: r.item, ...d })
      await audit(run, r, 'ROLE_STATUS', r.item, 'OK', JSON.stringify(d))
    },
    'patch',
  )
  save(
    'privacy/:id',
    { reason },
    async (run, d, r) => {
      const [req] = await run(queriesSQL.privacyRequest, {
        id: r.item,
      })
      check(req)
      const p = { id: req.user_id }
      if (req.kind === 'DELETE') {
        check(
          (await run(queriesSQL.customerRole, p)).length &&
            !(await run(queriesSQL.activeReservations, p)).length,
        )
        await run(queriesSQL.anonymize, p)
      }
      await run(queriesSQL.completeRequest, { id: r.item, reason: d.reason, actor: r.user.id })
    },
    'patch',
  )
  save(
    'room-types',
    { ...types, code: z.string().regex(/^[A-Z0-9_]{2,20}$/) },
    async (run, d) => (await run(queriesSQL.createRoomType, d))[0],
  )
  save(
    'room-types/:id',
    types,
    async (run, d, r) => {
      await lock(run, r.item)
      check((await run(queriesSQL.sellableType, { id: r.item })).length)
      check(
        !(
          await run(queriesSQL.conflictingGuests, {
            id: r.item,
            active: d.is_active,
            capacity: d.capacity,
          })
        ).length,
      )
      await run(queriesSQL.updateType, { ...d, id: r.item })
    },
    'patch',
  )
  save(
    'rooms',
    { room_number: z.string().regex(/^[A-Z0-9]{1,10}$/), floor: id, room_type_id: id },
    async (run, d) => (await run(queriesSQL.createRoom, d))[0],
  )
  save(
    'rooms/:id',
    { operational_status: z.enum(['ACTIVE', 'OUT_OF_SERVICE']) },
    async (run, d, r) => {
      const p = { id: r.item, ...d }
      if (d.operational_status !== 'ACTIVE')
        check(!(await run(queriesSQL.occupiedNights, { id: r.item, today: day() })).length)
      await run(queriesSQL.changeRoomStatus, p)
    },
    'patch',
  )
  save('blocks', { room_id: id, start_date: date, end_date: date, reason }, async (run, d, r) => {
    check(d.end_date > d.start_date && d.start_date >= day())
    const [room] = await run(queriesSQL.roomTypeForRoom, { room_id: d.room_id })
    check(room)
    await lock(run, room.room_type_id)
    check(!(await run(queriesSQL.conflicts, d)).length, 409, 'CONFLICT', 'Phòng có lịch trùng')
    await run(queriesSQL.createBlock, { ...d, actor: r.user.id })
  })
  save(
    'blocks/:id',
    {},
    async (run, d, r) => {
      await run(queriesSQL.endBlock, { id: r.item })
    },
    'patch',
  )
  for (const edit of [false, true]) {
    save(
      'price-rules' + (edit ? '/:id' : ''),
      rules,
      async (run, d, r) => {
        await lock(run, d.room_type_id)
        const p = { ...d, id: r.item || 0 }
        check(
          d.end_date >= d.start_date &&
            (!d.is_active || !(await run(queriesSQL.rateConflicts, p)).length),
          409,
          'OVERLAP',
          'Lịch giá trùng hoặc ngày không hợp lệ',
        )
        return (await run(edit ? queriesSQL.updateRate : queriesSQL.insertRate, p))[0]
      },
      edit ? 'patch' : 'post',
    )
    save(
      'services' + (edit ? '/:id' : ''),
      { name, price: money, is_active: flag },
      async (run, d, r) => {
        await run(edit ? queriesSQL.updateService : queriesSQL.insertService, { ...d, id: r.item })
      },
      edit ? 'patch' : 'post',
    )
  }
  save(
    'vouchers',
    {
      code: z.string().regex(/^[A-Z0-9]{2,30}$/),
      percent_off: id.max(90),
      max_discount: money,
      min_total: money,
      usage_limit: id,
      starts: date,
      ends: date,
      type_id: id.nullable(),
      active: flag,
    },
    async (run, d) => {
      check(d.ends >= d.starts)
      await run(queriesSQL.saveVoucher, d)
    },
  )
  save(
    'reviews/:id',
    { hidden: flag, reason, reply: z.string().max(500) },
    async (run, d, r) => {
      await run(queriesSQL.moderateReview, {
        ...d,
        id: r.item,
      })
    },
    'patch',
  )
}
