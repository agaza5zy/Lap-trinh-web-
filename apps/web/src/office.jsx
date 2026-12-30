import './pms.css'
import { useState, useEffect } from 'react'
import {
  LayoutDashboard,
  CalendarDays,
  BedDouble,
  UsersRound,
  Wallet,
  Settings2,
  ClipboardList,
  Sparkles,
  Clock,
  Menu,
  X,
  RefreshCw,
  ChevronRight,
  ArrowUpRight,
  Search,
} from 'lucide-react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip } from 'recharts'
import {
  Load,
  Action,
  SmartForm,
  useSession,
  useData,
  date,
  day,
  time,
  money,
  call,
  Empty,
  CTA,
  vn,
  labels,
  client,
  downloadFile,
} from './lib'
const sections = {
  reports: 'Báo cáo',
  alerts: 'Đối soát',
  transfers: 'Lịch sử chuyển phòng',
  rooms: 'Phòng',
  'room-types': 'Hạng phòng',
  blocks: 'Bảo trì',
  'price-rules': 'Lịch giá',
  services: 'Dịch vụ',
  vouchers: 'Mã ưu đãi',
  staff: 'Nhân viên',
  customers: 'Khách hàng',
  'staff-room-assignments': 'Phòng nhân viên',
  payments: 'Giao dịch',
  refunds: 'Hoàn tiền',
  reviews: 'Đánh giá',
  shifts: 'Lịch sử ca',
  settings: 'Chính sách',
  privacy: 'Yêu cầu dữ liệu',
  audit: 'Nhật ký',
  outbox: 'Thông báo',
}
const menuGroups = [
  { label: 'Tổng quan', icon: LayoutDashboard, keys: ['reports', 'dashboard'] },
  { label: 'Vận hành', icon: CalendarDays, keys: ['bookings', 'room-map', 'tasks', 'shift'] },
  { label: 'Quản lý phòng', icon: BedDouble, keys: ['rooms', 'room-types', 'blocks', 'price-rules'] },
  {
    label: 'Khách hàng & nhân sự',
    icon: UsersRound,
    keys: ['customers', 'reviews', 'staff', 'staff-room-assignments', 'transfers', 'shifts'],
  },
  { label: 'Tài chính', icon: Wallet, keys: ['payments', 'refunds', 'alerts'] },
  { label: 'Dịch vụ & ưu đãi', icon: Sparkles, keys: ['services', 'vouchers'] },
  { label: 'Hệ thống', icon: Settings2, keys: ['settings', 'privacy', 'audit', 'outbox'] },
]
function Status({ value }) {
  const tone = [
    'CONFIRMED',
    'SUCCEEDED',
    'ACTIVE',
    'CLEAN',
    'INSPECTED',
    'FREE',
    'COMPLETED',
    'OK',
    'SENT',
  ].includes(value)
    ? 'good'
    : ['PENDING', 'REQUESTED', 'PENDING_PAYMENT', 'RESERVED', 'DIRTY', 'CLEANING'].includes(value)
      ? 'wait'
      : [
            'CANCELLED',
            'FAILED',
            'REJECTED',
            'OUT_OF_SERVICE',
            'BLOCKED',
            'EXPIRED',
            'LOCKED',
            'NO_SHOW',
          ].includes(value)
        ? 'bad'
        : 'neutral'
  return <span className={'pms-status ' + tone}>{vn(value)}</span>
}
function Metric({ label, value, icon: Icon = ClipboardList }) {
  return (
    <div className="pms-metric">
      <span className="pms-metric-icon">
        <Icon size={19} />
      </span>
      <small>{label}</small>
      <strong>{value}</strong>
    </div>
  )
}
function Refresh({ data }) {
  return (
    <button
      type="button"
      className="light pms-refresh"
      disabled={data.isFetching}
      onClick={() => data.refetch()}
    >
      <RefreshCw size={16} />
      {data.isFetching ? 'Đang tải' : 'Làm mới'}
    </button>
  )
}
const number = 'number',
  text = 'text',
  dt = 'date',
  bool = 'checkbox'
const roomType = {
  name: text,
  capacity: number,
  base_price: number,
  description: text,
  amenities: text,
  is_active: bool,
}
const fields = {
  'room-types': { code: text, ...roomType },
  rooms: { room_number: text, floor: number, room_type_id: number },
  staff: {
    username: text,
    full_name: text,
    phone: 'tel',
    email: 'email',
    password: 'password',
    role: ['RECEPTIONIST', 'HOUSEKEEPING', 'ADMIN'],
  },
  blocks: { room_id: number, start_date: dt, end_date: dt, reason: text },
  'staff-room-assignments': { room_id: number, staff_id: number, start_date: dt, end_date: dt },
  'price-rules': {
    room_type_id: number,
    start_date: dt,
    end_date: dt,
    kind: ['HOLIDAY', 'WEEKEND'],
    price: number,
    is_active: bool,
  },
  services: { name: text, price: number, is_active: bool },
  vouchers: {
    code: text,
    percent_off: number,
    max_discount: number,
    min_total: number,
    usage_limit: number,
    starts: dt,
    ends: dt,
    type_id: number,
    active: bool,
  },
}
const edit = {
  alerts: { reason: text },
  ...fields,
  'room-types': roomType,
  rooms: { operational_status: ['ACTIVE', 'OUT_OF_SERVICE'] },
  staff: { role: ['RECEPTIONIST', 'HOUSEKEEPING', 'ADMIN'], status: ['ACTIVE', 'LOCKED'] },
  customers: { role: ['CUSTOMER'], status: ['ACTIVE', 'LOCKED'] },
  reviews: { hidden: bool, reason: text, reply: text },
  privacy: { reason: text },
}
delete edit.blocks
delete edit['staff-room-assignments']
function Table({ rows, tools }) {
  if (!rows.length) return <Empty />
  const keys = Object.keys(rows[0]).filter(
    (k) =>
      !['idempotency_key', 'row_ver', 'target_type', 'password_hash', 'password', 'token_hash'].includes(
        k,
      ),
  )
  return (
    <div className="scroll">
      <table>
        <thead>
          <tr>
            {tools && <th>Thao tác</th>}
            {keys.map((k) => (
              <th key={k}>{labels[k] || k.toUpperCase()}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((x, i) => (
            <tr key={i}>
              {tools && <td>{tools(x)}</td>}
              {keys.map((k) => (
                <td key={k}>
                  {[
                    'status',
                    'occupancy',
                    'housekeeping_status',
                    'operational_status',
                    'result',
                  ].includes(k) ? (
                    <Status value={x[k]} />
                  ) : typeof x[k] === 'boolean' ? (
                    x[k] ? (
                      'Có'
                    ) : (
                      'Không'
                    )
                  ) : x[k] && (/_at$/.test(k) || k === 'next_retry_at') ? (
                    time(x[k])
                  ) : x[k] && (/_date$/.test(k) || ['starts', 'ends'].includes(k)) ? (
                    date(x[k])
                  ) : [
                      'amount',
                      'base_price',
                      'price',
                      'opening',
                      'counted',
                      'variance',
                      'movements',
                      'total',
                      'paid',
                      'max_discount',
                      'min_total',
                    ].includes(k) && x[k] != null ? (
                    money(x[k])
                  ) : (
                    vn(x[k])
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
function Manager({ path }) {
  const { toast } = useSession()
  const [page, set] = useState(1),
    [search, find] = useState(''),
    [item, pick] = useState(null)
  const base = '/admin/' + path,
    data = useData(base + '?pageSize=20&page=' + page + '&search=' + encodeURIComponent(search))
  const creating = item && !item.id && !item.booking_id && !(path === 'vouchers' && item.code)
  const save = async (d) => {
    if (item.transfer) {
      await call(base + '/' + item.id + '/transfer', d)
      pick(null)
      return 'Đã chuyển phòng và lưu lịch sử'
    }
    const url = path === 'customers' ? '/admin/staff' : base
    await call(
      creating || path === 'vouchers' ? url : url + '/' + (item.id || item.booking_id),
      d,
      creating || path === 'vouchers' ? 'POST' : 'PATCH',
    )
    pick(null)
    return 'Đã lưu thay đổi'
  }
  const tools = (x) => (
    <div className="flex gap-2">
      {path === 'room-types' && (
        <label>
          Ảnh mới
          <input
            type="file"
            accept="image/jpeg,image/webp,image/png"
            onChange={async (e) => {
              const file = e.target.files[0]
              if (!file) return
              try {
                if (file.size > 5242880) throw Error('Ảnh tối đa 5 MB')
                const { token } = await call('/auth/csrf')
                const res = await fetch('/api/v1/admin/room-types/' + x.id + '/images', {
                  method: 'POST',
                  body: file,
                  headers: { 'X-CSRF-Token': token, 'Content-Type': file.type },
                })
                if (!res.ok) throw Error((await res.json()).error.message)
                await client.invalidateQueries()
                toast('Đã đổi ảnh đại diện')
              } catch (err) {
                toast(err.message, true)
              }
            }}
          />
        </label>
      )}
      {path === 'staff-room-assignments' && x.status === 'ACTIVE' && x.end_date.slice(0, 10) > day() && (
        <button
          className="light"
          onClick={() => {
            pick({
              id: x.id,
              transfer: true,
              start_date: x.start_date.slice(0, 10) > day() ? x.start_date : day(),
            })
            window.scrollTo(0, 0)
          }}
        >
          Chuyển phòng
        </button>
      )}
      {path === 'outbox' && x.status === 'FAILED' && (
        <Action
          confirm="Gửi lại thông báo?"
          go={async () => {
            await call(base + '/' + x.id, {}, 'PATCH')
            return 'Đã đưa vào hàng đợi'
          }}
        >
          Thử lại
        </Action>
      )}
      {edit[path] && !x.processed_at && !x.resolved_at && (
        <button
          className="light"
          onClick={() => {
            pick(x)
            window.scrollTo(0, 0)
          }}
        >
          {path === 'alerts' ? 'Đóng cảnh báo' : path === 'privacy' ? 'Xử lý' : 'Sửa'}
        </button>
      )}
      {['blocks', 'staff-room-assignments'].includes(path) && x.status === 'ACTIVE' && (
        <Action
          confirm="Kết thúc lịch này?"
          go={async () => {
            await call(base + '/' + x.id, {}, 'PATCH')
            return 'Đã kết thúc'
          }}
        >
          Kết thúc
        </Action>
      )}
      {path === 'refunds' &&
        x.status === 'REQUESTED' &&
        ['approve', 'reject'].map((k) => (
          <Action
            key={k}
            kind={k === 'approve' ? '' : 'light'}
            go={async () => {
              const reason = prompt('Nhập lý do quyết định')
              if (reason) {
                await call('/refunds/' + x.id + '/' + k, { reason })
                return 'Đã xử lý'
              }
            }}
          >
            {k === 'approve' ? 'Duyệt' : 'Từ chối'}
          </Action>
        ))}
      {path === 'payments' && <Link to={'/my-bookings/' + x.booking_id}>Đơn</Link>}
    </div>
  )
  return (
    <>
      <div className="heading">
        <h2>{sections[path]}</h2>
        {path === 'alerts' && (
          <Action
            go={async () => {
              const d = await call('/admin/reconcile', {})
              return 'Còn ' + d.pending + ' cảnh báo cần kiểm tra'
            }}
          >
            Đối soát ngay
          </Action>
        )}
        {fields[path] && (
          <button onClick={() => pick({ is_active: true, active: true })}>Thêm mới</button>
        )}
      </div>
      {item && (
        <div className="panel">
          <div className="heading">
            <h3>{creating ? 'Thêm mới' : 'Cập nhật'}</h3>
            <button className="light" onClick={() => pick(null)}>
              Đóng
            </button>
          </div>
          <SmartForm
            key={JSON.stringify(item)}
            initial={item}
            fields={
              item.transfer
                ? { room_id: number, start_date: dt, reason: text }
                : creating
                  ? fields[path]
                  : edit[path]
            }
            onSave={save}
            confirm={
              ['customers', 'staff', 'privacy'].includes(path) ? 'Xác nhận thay đổi tài khoản?' : null
            }
          />
        </div>
      )}
      <form
        className="filters"
        onSubmit={(e) => {
          e.preventDefault()
          find(e.currentTarget.search.value)
          set(1)
        }}
      >
        <input
          name="search"
          aria-label="Tìm kiếm"
          type="search"
          placeholder="Tìm kiếm trong danh sách"
        />
        <button>
          <Search size={16} /> Lọc
        </button>
        <Refresh data={data} />
      </form>
      <Load data={data}>
        {({ items, total }) => (
          <>
            <Table
              rows={items}
              tools={
                edit[path] ||
                ['blocks', 'staff-room-assignments', 'refunds', 'payments', 'outbox'].includes(path)
                  ? tools
                  : null
              }
            />
            <div className="filters">
              <button disabled={page <= 1} onClick={() => set(page - 1)}>
                Trước
              </button>
              Trang {page} · {total} dòng
              <button disabled={page * 20 >= total} onClick={() => set(page + 1)}>
                Sau
              </button>
            </div>
          </>
        )}
      </Load>
    </>
  )
}
function Reports() {
  const [from, set] = useState(day(-29)),
    [to, end] = useState(day())
  const qs = '?from=' + from + '&to=' + to,
    data = useData(from && to && from <= to ? '/admin/reports' + qs : null)
  return (
    <>
      <h2>Tổng quan doanh thu</h2>
      <p className="pms-muted">Theo dõi số liệu giao dịch mô phỏng theo khoảng thời gian đã chọn.</p>
      <div className="filters">
        <label>
          Từ ngày
          <input type="date" value={from} onChange={(e) => set(e.target.value)} />
        </label>
        <label>
          Đến ngày
          <input type="date" value={to} onChange={(e) => end(e.target.value)} />
        </label>
        <Action
          disabled={!from || !to || from > to}
          go={() => downloadFile('/admin/reports/export' + qs, 'VNHotel-demo.xlsx')}
        >
          Xuất Excel
        </Action>
      </div>
      {!from || !to || from > to ? (
        <p className="error">Chọn khoảng ngày hợp lệ.</p>
      ) : (
        <Load data={data}>
          {(v) => (
            <>
              <div className="pms-metrics">
                <Metric label="Thực thu" value={money(v.gross)} icon={Wallet} />
                <Metric label="Đã hoàn" value={money(v.refunded)} icon={Wallet} />
                <Metric label="Doanh thu ròng" value={money(v.net)} icon={LayoutDashboard} />
                <Metric label="Đơn đặt" value={v.bookings} icon={CalendarDays} />
                <Metric
                  label="Công suất"
                  value={Number(v.occupancy).toFixed(2) + '%'}
                  icon={BedDouble}
                />
                <Metric
                  label="Tỷ lệ hủy"
                  value={Number(v.cancellation).toFixed(1) + '%'}
                  icon={ClipboardList}
                />
              </div>
              <div className="panel">
                <h3>Thu theo phương thức</h3>
                {v.methods.length ? (
                  <ResponsiveContainer width="100%" height={250}>
                    <BarChart data={v.methods}>
                      <XAxis dataKey="method" />
                      <YAxis width={90} tickFormatter={(x) => x / 1000 + 'k'} />
                      <Tooltip formatter={money} />
                      <Bar dataKey="amount" name="Thu" fill="#216051" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <Empty />
                )}
              </div>
              <h3>Đơn theo nguồn</h3>
              <Table rows={v.channels} />
              <h3>Tiền ca</h3>
              <Table rows={v.shifts} />
            </>
          )}
        </Load>
      )}
    </>
  )
}
function MapView({ hk }) {
  const { user } = useSession()
  const [floor, set] = useState(1),
    [filter, pick] = useState(''),
    [state, setState] = useState(''),
    [cleanState, setCleanState] = useState('')
  const path = hk ? '/housekeeping/tasks' : '/staff/room-map'
  const data = useData(path + '?floor=' + floor + '&pageSize=100', 30000)
  const occupancy = (x) =>
    !x.is_sellable ? 'INTERNAL' : x.operational_status !== 'ACTIVE' ? 'BLOCKED' : x.occupancy
  return (
    <>
      <div className="heading">
        <h2>{hk ? 'Điều phối buồng phòng' : 'Sơ đồ phòng theo tầng'}</h2>
        <Refresh data={data} />
      </div>
      <p>400 phòng · 380 phòng kinh doanh · 20 phòng nội bộ</p>
      <div className="filters">
        <select aria-label="Tầng" value={floor} onChange={(e) => set(e.target.value)}>
          {Array.from({ length: 10 }, (_, i) => (
            <option key={i} value={i + 1}>
              Tầng {i + 1}
            </option>
          ))}
        </select>
        <select aria-label="Trạng thái lưu trú" value={state} onChange={(e) => setState(e.target.value)}>
          <option value="">Mọi trạng thái lưu trú</option>
          {[
            ['FREE', 'Trống'],
            ['RESERVED', 'Đã đặt'],
            ['OCCUPIED', 'Đang ở'],
            ['BLOCKED', 'Bảo trì'],
            ['INTERNAL', 'Nội bộ'],
          ].map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
        <select
          aria-label="Trạng thái vệ sinh"
          value={cleanState}
          onChange={(e) => setCleanState(e.target.value)}
        >
          <option value="">Mọi trạng thái vệ sinh</option>
          {['DIRTY', 'CLEANING', 'CLEAN', 'INSPECTED'].map((k) => (
            <option value={k} key={k}>
              {vn(k)}
            </option>
          ))}
        </select>
        <input
          aria-label="Tìm phòng"
          placeholder="Lọc phòng, trạng thái…"
          value={filter}
          onChange={(e) => pick(e.target.value)}
        />
      </div>
      <Load data={data}>
        {({ items }) => {
          const rooms = items.filter(
            (x) =>
              (!state || occupancy(x) === state) &&
              (!cleanState || x.housekeeping_status === cleanState) &&
              Object.values(x).map(vn).join(' ').toLowerCase().includes(filter.toLowerCase()),
          )
          return (
            <>
              <div className="map-legend">
                {[
                  ['FREE', 'Trống'],
                  ['RESERVED', 'Đã đặt'],
                  ['OCCUPIED', 'Đang ở'],
                  ['BLOCKED', 'Bảo trì'],
                  ['INTERNAL', 'Nội bộ'],
                ].map(([status, label]) => (
                  <button
                    type="button"
                    key={status}
                    aria-pressed={state === status}
                    onClick={() => setState(state === status ? '' : status)}
                    className={'map-tag ' + status}
                  >
                    {label} ·{' '}
                    {
                      items.filter(
                        (x) =>
                          (x.is_sellable
                            ? x.operational_status !== 'ACTIVE'
                              ? 'BLOCKED'
                              : x.occupancy
                            : 'INTERNAL') === status,
                      ).length
                    }
                  </button>
                ))}
              </div>
              {hk && (
                <div className="map-legend">
                  {['DIRTY', 'CLEANING', 'CLEAN', 'INSPECTED'].map((k) => (
                    <button
                      type="button"
                      className="light"
                      aria-pressed={cleanState === k}
                      key={k}
                      onClick={() => setCleanState(cleanState === k ? '' : k)}
                    >
                      {vn(k)} · {items.filter((x) => x.housekeeping_status === k).length}
                    </button>
                  ))}
                </div>
              )}
              <small>
                Tầng {floor} · {rooms.length}/{items.length} phòng hiển thị
              </small>
              {!rooms.length && <Empty>Không có phòng khớp bộ lọc.</Empty>}
              <div className="room-map-grid">
                {rooms.map((x) => {
                  const next = { DIRTY: 'CLEANING', CLEANING: 'CLEAN', CLEAN: 'INSPECTED' }[
                    x.housekeeping_status
                  ]
                  return (
                    <div
                      className={
                        'panel map-tile ' +
                        (x.is_sellable
                          ? x.operational_status !== 'ACTIVE'
                            ? 'BLOCKED'
                            : x.occupancy
                          : 'INTERNAL')
                      }
                      key={x.id}
                    >
                      <small>
                        #{x.id} · {x.name}
                      </small>
                      <h3>Phòng {x.room_number}</h3>
                      <p>
                        <Status value={occupancy(x) === 'INTERNAL' ? 'Nội bộ' : occupancy(x)} />{' '}
                        <Status value={x.housekeeping_status} />
                      </p>
                      {x.operational_status !== 'ACTIVE' && <b>Ngừng sử dụng</b>}
                      {x.cleaner && <small>Đang dọn · nhân viên #{x.cleaner}</small>}
                      {x.damage && <p className="error">{x.damage}</p>}
                      {hk && (
                        <div className="filters">
                          {next &&
                            x.occupancy !== 'OCCUPIED' &&
                            (!x.cleaner || x.cleaner === user.id || user.role === 'ADMIN') && (
                              <Action
                                go={async () => {
                                  await call(path + '/' + x.id, { status: next }, 'PATCH')
                                  return 'Đã cập nhật'
                                }}
                              >
                                {vn(next)}
                              </Action>
                            )}
                          <Action
                            kind="light"
                            go={async () => {
                              const note = prompt('Mô tả hư hỏng')
                              if (note) {
                                await call(path + '/' + x.id, { status: 'DAMAGE', note }, 'PATCH')
                                return 'Đã báo hỏng'
                              }
                            }}
                          >
                            Báo hỏng
                          </Action>
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            </>
          )
        }}
      </Load>
    </>
  )
}
function BookingTable({ rows }) {
  if (!rows.length) return <Empty>Không có đơn đặt phòng phù hợp.</Empty>
  return (
    <div className="scroll pms-table">
      <table>
        <thead>
          <tr>
            <th>Mã đơn / khách</th>
            <th>Phòng</th>
            <th>Nhận - trả</th>
            <th>Tổng đơn</th>
            <th>Trạng thái</th>
            <th>Chi tiết</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((b) => (
            <tr key={b.id}>
              <td>
                <b>{b.code}</b>
                <small className="pms-cell-sub">{b.guest_name}</small>
              </td>
              <td>
                <b>{b.roomNumber}</b>
                <small className="pms-cell-sub">{b.name}</small>
              </td>
              <td>
                {date(b.checkIn)}
                <small className="pms-cell-sub">{date(b.checkOut)}</small>
              </td>
              <td>{money(b.total)}</td>
              <td>
                <Status value={b.status} />
              </td>
              <td>
                <Link className="pms-detail-link" to={'/my-bookings/' + b.id}>
                  Mở đơn <ArrowUpRight size={14} />
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
function DeskBookings() {
  const [page, setPage] = useState(1),
    [search, setSearch] = useState(''),
    [term, setTerm] = useState(''),
    [status, setStatus] = useState('')
  const data = useData(
    '/bookings?pageSize=20&page=' +
      page +
      '&search=' +
      encodeURIComponent(term) +
      (status ? '&status=' + status : ''),
    30000,
  )
  return (
    <>
      <div className="heading">
        <h2>Quản lý đơn đặt</h2>
        <CTA to="/rooms">Tạo đơn hộ</CTA>
      </div>
      <form
        className="filters"
        onSubmit={(e) => {
          e.preventDefault()
          setPage(1)
          setTerm(search.trim())
        }}
      >
        <input
          aria-label="Tìm đơn"
          placeholder="Mã đơn, tên khách, số phòng..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          maxLength={120}
        />
        <select
          aria-label="Trạng thái đơn"
          value={status}
          onChange={(e) => {
            setStatus(e.target.value)
            setPage(1)
          }}
        >
          <option value="">Mọi trạng thái</option>
          {[
            'PENDING_PAYMENT',
            'CONFIRMED',
            'CHECKED_IN',
            'COMPLETED',
            'CANCELLED',
            'EXPIRED',
            'NO_SHOW',
          ].map((k) => (
            <option key={k} value={k}>
              {vn(k)}
            </option>
          ))}
        </select>
        <button>
          <Search size={16} /> Tìm
        </button>
        <Refresh data={data} />
      </form>
      <Load data={data}>
        {({ items, total }) => (
          <>
            <p className="pms-muted">{total} đơn phù hợp</p>
            <BookingTable rows={items} />
            <div className="filters">
              <button disabled={page === 1} onClick={() => setPage(page - 1)}>
                Trước
              </button>
              Trang {page}
              <button disabled={page * 20 >= total} onClick={() => setPage(page + 1)}>
                Sau
              </button>
            </div>
          </>
        )}
      </Load>
    </>
  )
}
function Dashboard() {
  const [dt, set] = useState(day()),
    [shift, selectShift] = useState(''),
    shifts = useData('/me/shifts'),
    data = useData('/staff/dashboard?date=' + dt + (shift ? '&shift=' + shift : ''))
  return (
    <>
      <div className="heading">
        <h2>Lịch lễ tân</h2>
        <div className="flex gap-2 flex-wrap">
          <Refresh data={data} />
          <CTA to="/rooms">Tạo đơn hộ</CTA>
        </div>
      </div>
      <div className="filters">
        <label>
          Hoạt động theo ca
          <select value={shift} onChange={(e) => selectShift(e.target.value)}>
            <option value="">Tất cả đơn trong ngày</option>
            {shifts.data?.items.map((s) => (
              <option key={s.id} value={s.id}>
                Ca #{s.id} · {time(s.opened_at)}
              </option>
            ))}
          </select>
        </label>
        <label>
          Ngày làm việc
          <input type="date" value={dt} onChange={(e) => set(e.target.value)} />
        </label>
      </div>
      <Load data={data}>
        {({ bookings, dirty }) => (
          <>
            <div className="pms-metrics">
              <Metric
                label="Khách đến"
                value={bookings.filter((b) => b.status === 'CONFIRMED' && b.checkIn === dt).length}
                icon={CalendarDays}
              />
              <Metric
                label="Khách đi"
                value={bookings.filter((b) => b.status === 'CHECKED_IN' && b.checkOut === dt).length}
                icon={CalendarDays}
              />
              <Metric
                label="Đang ở"
                value={bookings.filter((b) => b.status === 'CHECKED_IN').length}
                icon={BedDouble}
              />
              <Metric label="Cần dọn" value={dirty} icon={Sparkles} />
              <Metric label="Không đến" value={bookings.filter((b) => b.status === 'NO_SHOW').length} />
            </div>
            <h3>Đơn liên quan đến ngày làm việc</h3>
            <BookingTable rows={bookings} />
          </>
        )}
      </Load>
    </>
  )
}
function Ledger({ id }) {
  const records = useData('/me/shifts/' + id + '/movements')
  return <Load data={records}>{({ items }) => <Table rows={items} />}</Load>
}
function Shift() {
  const [ledger, setLedger] = useState(null)
  const data = useData('/me/shifts'),
    { user } = useSession()
  return (
    <>
      <h2>Ca của tôi</h2>
      <Load data={data}>
        {({ items }) => {
          const current = items.find((s) => !s.closed_at),
            active = !!current
          return (
            <>
              <div className="pms-shift-banner">
                <Clock size={23} />
                <div>
                  <b>{active ? 'Ca đang mở' : 'Chưa mở ca'}</b>
                  <small>
                    {active ? 'Mở lúc ' + time(current.opened_at) : 'Mở ca trước khi bắt đầu công việc.'}
                  </small>
                </div>
                <Status value={active ? 'ACTIVE' : 'ENDED'} />
              </div>
              {active && user.role !== 'HOUSEKEEPING' && (
                <div className="pms-metrics">
                  <Metric label="Tiền đầu ca" value={money(current.opening)} icon={Wallet} />
                  <Metric label="Biến động tiền mặt" value={money(current.movements)} icon={Wallet} />
                  <Metric
                    label="Tiền mặt dự kiến"
                    value={money(Number(current.opening) + Number(current.movements))}
                    icon={Wallet}
                  />
                </div>
              )}
              {(active
                ? user.role === 'HOUSEKEEPING'
                  ? ['close']
                  : ['movement', 'close']
                : ['open']
              ).map((k) => (
                <div className="panel" key={k}>
                  <h3>
                    {
                      {
                        open: 'Mở ca · Tiền đầu ca',
                        movement: 'Thu (+) hoặc chi (−)',
                        close: 'Đóng ca · Tiền kiểm đếm',
                      }[k]
                    }
                  </h3>
                  <SmartForm
                    fields={{ amount: number, note: text }}
                    initial={user.role === 'HOUSEKEEPING' ? { amount: 0 } : {}}
                    submit={{ open: 'Mở ca', movement: 'Ghi nhận thu / chi', close: 'Đóng ca' }[k]}
                    confirm={k === 'close' ? 'Xác nhận kết thúc ca?' : null}
                    onSave={async (d) => {
                      await call('/shifts/' + k, d)
                      return 'Đã ghi nhận'
                    }}
                  />
                </div>
              ))}
              <h3>Lịch sử ca làm việc</h3>
              <Table
                rows={items}
                tools={
                  user.role === 'HOUSEKEEPING'
                    ? null
                    : (x) => (
                        <button className="light" onClick={() => setLedger(x.id)}>
                          Sổ ca #{x.id}
                        </button>
                      )
                }
              />
              {ledger && (
                <div className="panel">
                  <h3>Sổ ca #{ledger}</h3>
                  <Ledger id={ledger} />
                </div>
              )}
            </>
          )
        }}
      </Load>
    </>
  )
}
function Settings() {
  const data = useData('/admin/settings')
  const keys = {
    hotelName: 'Tên khách sạn',
    BANK_QR: 'Cho phép QR',
    MOMO: 'Cho phép MoMo',
    VNPAY: 'Cho phép VNPAY',
    allowEarly: 'Nhận sớm có lý do',
    allowLate: 'Trả muộn có lý do',
    checkIn: 'Giờ nhận',
    checkOut: 'Giờ trả',
    noShow: 'Giờ chốt không đến hôm sau',
    full: 'Số giờ hoàn 100%',
    half: 'Số giờ hoàn 50%',
    weekend: 'Cuối tuần +%',
    holiday: 'Ngày lễ +%',
  }
  return (
    <>
      <h2>Chính sách lưu trú</h2>
      <p>Thay đổi áp dụng cho đơn mới. Đơn trực tuyến trả đủ 100% trong 15 phút. Giá đã gồm thuế phí.</p>
      <Load data={data}>
        {(v) => (
          <div className="panel">
            <SmartForm
              key={v.version}
              fields={Object.fromEntries(
                Object.entries(keys).map(([k, x]) => [
                  x,
                  k === 'hotelName' ? text : typeof v[k] === 'boolean' ? bool : number,
                ]),
              )}
              initial={Object.fromEntries(Object.entries(keys).map(([k, x]) => [x, v[k]]))}
              onSave={async (d) => {
                await call(
                  '/admin/settings',
                  {
                    ...Object.fromEntries(Object.entries(keys).map(([k, x]) => [k, d[x]])),
                    version: v.version,
                  },
                  'PATCH',
                )
                await client.invalidateQueries({ queryKey: ['/config/public'] })
                return 'Đã cập nhật chính sách'
              }}
            />
          </div>
        )}
      </Load>
    </>
  )
}
export default function Office() {
  const { user } = useSession(),
    admin = user.role === 'ADMIN',
    hk = user.role === 'HOUSEKEEPING'
  const [, root, sub] = useLocation().pathname.split('/')
  const path = sub || (root === 'admin' ? 'reports' : root === 'staff' ? 'dashboard' : 'tasks')
  const nav = {
    ...(admin ? sections : {}),
    ...(!hk ? { dashboard: 'Lễ tân', bookings: 'Đơn đặt', 'room-map': 'Sơ đồ phòng' } : {}),
    ...(admin || hk ? { tasks: 'Buồng phòng' } : {}),
    shift: 'Ca của tôi',
  }
  const [menu, setMenu] = useState(false)
  useEffect(() => setMenu(false), [path, root])
  return (
    <div className="office pms">
      <div className="pms-mobile-bar">
        <button
          type="button"
          className="light"
          onClick={() => setMenu(!menu)}
          aria-expanded={menu}
          aria-controls="pms-navigation"
        >
          {menu ? <X size={19} /> : <Menu size={19} />} Menu nghiệp vụ
        </button>
        <span>{nav[path] || 'Không tìm thấy'}</span>
      </div>
      <aside id="pms-navigation" className={menu ? 'pms-sidebar open' : 'pms-sidebar'}>
        <div className="pms-identity">
          <span className="pms-identity-icon">
            <BedDouble size={22} />
          </span>
          <div>
            <b>VNHotel PMS</b>
            <small>
              {vn(user.role)} · {user.username}
            </small>
          </div>
        </div>
        {menuGroups.map(({ label, icon: Icon, keys }) => {
          const links = keys.filter((k) => nav[k])
          return (
            links.length > 0 && (
              <div className="pms-nav-group" key={label}>
                <div className="pms-nav-label">
                  <Icon size={15} />
                  {label}
                </div>
                {links.map((k) => (
                  <NavLink
                    key={k}
                    to={'/' + root + '/' + k}
                    className={k === path ? 'active' : ''}
                    onClick={() => setMenu(false)}
                  >
                    {nav[k]}
                    {k === path && <ChevronRight size={14} />}
                  </NavLink>
                ))}
              </div>
            )
          )
        })}
        <Link className="pms-public-link" to="/">
          Về website khách hàng <ArrowUpRight size={15} />
        </Link>
      </aside>
      <section className="pms-content">
        <div className="pms-breadcrumb">
          <span>{vn(user.role)}</span>
          <ChevronRight size={15} />
          <b>{nav[path] || 'Không tìm thấy'}</b>
        </div>
        {!nav[path] ? (
          <Empty>Không tìm thấy chức năng phù hợp.</Empty>
        ) : (
          {
            reports: <Reports />,
            settings: <Settings />,
            dashboard: <Dashboard />,
            tasks: <MapView hk />,
            bookings: <DeskBookings />,
            'room-map': <MapView />,
            shift: <Shift />,
          }[path] || <Manager key={path} path={path} />
        )}
      </section>
    </div>
  )
}
