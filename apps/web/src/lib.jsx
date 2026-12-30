import { useState, useEffect, createContext, useContext } from 'react'
import { useQuery, QueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { TreePine, ArrowRight } from 'lucide-react'
export const client = new QueryClient({
  defaultOptions: { queries: { retry: false, staleTime: 15000, refetchOnWindowFocus: false } },
})
export const Session = createContext(null)
export const useSession = () => useContext(Session)
let csrf
export async function call(path, body, method = body ? 'POST' : 'GET', key = crypto.randomUUID()) {
  if (body && !csrf) csrf = (await call('/auth/csrf')).token
  const res = await fetch('/api/v1' + path, {
    method,
    headers: body
      ? { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf, 'Idempotency-Key': key }
      : {},
    body: body ? JSON.stringify(body) : undefined,
  })
  if (res.status === 204) return {}
  const json = await res.json().catch(() => ({}))
  if (!res.ok) {
    if (json.error?.code === 'REAUTH_REQUIRED') {
      await verifyAgain()
      return call(path, body, method, key)
    }
    if (json.error?.code === 'CSRF') csrf = null
    if (res.status === 401 && path === '/me') return null
    throw Error(
      (json.error?.message || 'Không thể kết nối, vui lòng thử lại') +
        (json.error?.fields?.length
          ? ' · ' + json.error.fields.map((k) => labels[k] || k).join(', ')
          : ''),
    )
  }
  return json
}
export function useData(path, interval = false) {
  return useQuery({
    queryKey: [path],
    queryFn: () => call(path),
    enabled: !!path,
    refetchInterval: interval,
  })
}
export function Load({ data, children }) {
  if (data.isError)
    return (
      <div className="notice error">
        {data.error.message} <button onClick={() => data.refetch()}>Thử lại</button>
      </div>
    )
  if (!data.data) return <p role="status">Đang tải…</p>
  return children(data.data)
}
export const money = (n) => Number(n).toLocaleString('vi-VN') + ' ₫'
export const day = (n = 0) => new Date(Date.now() + 25200000 + n * 86400000).toISOString().slice(0, 10)
export const date = (x) => x?.slice(0, 10).split('-').reverse().join('/')
export const time = (x) =>
  x ? new Date(x).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' }) : '—'
export const states = {
  CONFIRMED: 'Đã xác nhận',
  PENDING_PAYMENT: 'Đang giữ phòng',
  CHECKED_IN: 'Đang ở',
  COMPLETED: 'Đã trả phòng',
  CANCELLED: 'Đã hủy',
  EXPIRED: 'Hết hạn',
  NO_SHOW: 'Không đến',
  PENDING: 'Đang chờ',
  FAILED: 'Không thành công',
  SUCCEEDED: 'Thành công',
  REQUESTED: 'Chờ duyệt',
  REJECTED: 'Từ chối',
  CLEAN: 'Sạch',
  CLEANING: 'Đang dọn',
  DIRTY: 'Cần dọn',
  INSPECTED: 'Đã kiểm tra',
  OCCUPIED: 'Đang ở',
  RESERVED: 'Đã đặt',
  BLOCKED: 'Bảo trì',
  FREE: 'Trống',
  CUSTOMER: 'Khách hàng',
  ADMIN: 'Quản trị',
  RECEPTIONIST: 'Lễ tân',
  HOUSEKEEPING: 'Buồng phòng',
  ACTIVE: 'Hoạt động',
  LOCKED: 'Đã khóa',
  OUT_OF_SERVICE: 'Ngừng sử dụng',
  BANK_QR: 'QR ngân hàng',
  MOMO: 'Ví MoMo',
  VNPAY: 'VNPAY',
  CASH: 'Tiền mặt',
  CASH_BANK_DEMO: 'Chuyển khoản quầy',
  WEEKEND: 'Cuối tuần',
  HOLIDAY: 'Ngày lễ',
  STAFF: 'Quầy',
  WEB: 'Trực tuyến',
  PENDING_TIMEOUT: 'Quá hạn thanh toán',
  MISSING_EVENT: 'Thiếu sự kiện khớp tiền',
  MAIL_FAILED: 'Gửi thư thất bại',
  EXCESS_PAYMENT: 'Thu dư',
  REFUND_OVERDUE: 'Hoàn chậm',
  TRANSFERRED: 'Đã chuyển',
  ENDED: 'Kết thúc',
  EXPORT: 'Xuất dữ liệu',
  DELETE: 'Xóa dữ liệu',
  CORRECT: 'Chỉnh sửa',
  SENT: 'Đã gửi',
}
export const vn = (x) => states[x] ?? String(x ?? '—')
export const labels = {
  username: 'Tên đăng nhập',
  password: 'Mật khẩu',
  confirmPassword: 'Xác nhận mật khẩu',
  fullName: 'Họ tên',
  full_name: 'Họ tên',
  phone: 'Điện thoại',
  birthDate: 'Ngày sinh',
  email: 'Email',
  identifier: 'Tên đăng nhập hoặc email',
  newPassword: 'Mật khẩu mới',
  otp: 'Mã OTP',
  guestName: 'Họ tên khách',
  guestPhone: 'Điện thoại',
  guestEmail: 'Email liên hệ',
  voucherCode: 'Mã ưu đãi',
  note: 'Ghi chú',
  checkIn: 'Ngày nhận',
  checkOut: 'Ngày trả',
  guests: 'Số khách',
  reason: 'Lý do',
  amount: 'Số tiền (₫)',
  name: 'Tên',
  role: 'Vai trò',
  status: 'Trạng thái',
  room_id: 'ID phòng',
  room_type_id: 'ID hạng phòng',
  room_number: 'Số phòng',
  floor: 'Tầng',
  code: 'Mã',
  capacity: 'Sức chứa',
  base_price: 'Giá cơ bản',
  price: 'Giá',
  is_active: 'Đang áp dụng',
  description: 'Mô tả',
  amenities: 'Tiện nghi, cách nhau bằng dấu phẩy',
  start_date: 'Từ ngày',
  end_date: 'Đến ngày',
  kind: 'Loại',
  staff_id: 'ID nhân viên',
  percent_off: 'Giảm (%)',
  max_discount: 'Giảm tối đa',
  min_total: 'Tối thiểu',
  usage_limit: 'Lượt tối đa',
  starts: 'Bắt đầu',
  ends: 'Kết thúc',
  type_id: 'ID hạng phòng (tùy chọn)',
  active: 'Hiệu lực',
  reply: 'Phản hồi',
  hidden: 'Ẩn nhận xét',
  operational_status: 'Kinh doanh',
  housekeeping_status: 'Vệ sinh',
  occupancy: 'Lưu trú',
  damage: 'Báo hỏng',
  method: 'Kênh',
  provider: 'Nguồn',
  provider_ref: 'Mã giao dịch',
  decision: 'Quyết định',
  payment_id: 'ID giao dịch',
  booking_id: 'ID đơn',
  paid_at: 'Thời điểm thu',
  created_at: 'Ngày tạo',
  refunded_at: 'Ngày hoàn',
  approved_by: 'Người duyệt',
  requested_by: 'Người yêu cầu',
  actor_id: 'Người thao tác',
  action: 'Thao tác',
  result: 'Kết quả',
  target_id: 'Đối tượng',
  rating: 'Sao',
  comment: 'Nhận xét',
  opened_at: 'Mở ca',
  closed_at: 'Đóng ca',
  opening: 'Đầu ca',
  counted: 'Kiểm đếm',
  variance: 'Chênh lệch',
  movements: 'Biến động',
  user_id: 'ID người dùng',
  processed_at: 'Đã xử lý',
  template: 'Loại thư',
  attempts: 'Lượt thử',
  discrepancy: 'Sai lệch',
  is_sellable: 'Mở bán',
  created_by: 'Người tạo',
  is_simulated: 'Mô phỏng',
  next_retry_at: 'Thử lại',
  metadata: 'Chi tiết',
  correlation_id: 'Mã tra cứu',
  old_id: 'Phân công cũ',
  new_id: 'Phân công mới',
  actor: 'Người thực hiện',
  opening_note: 'Ghi chú đầu ca',
  processed_by: 'Người xử lý',
  changed_at: 'Ngày chuyển',
  resolved_by: 'Người xử lý',
  detected_at: 'Phát hiện',
  resolved_at: 'Đã đóng',
  resolution: 'Cách xử lý',
  cleaner: 'Người dọn',
  target_type: 'Loại đối tượng',
}
export function Brand() {
  const { config } = useSession()
  return (
    <Link className="brand" to="/">
      <TreePine size={32} strokeWidth={1.4} /> {config?.hotelName || 'VNHotel'}
    </Link>
  )
}
export function Timer({ until }) {
  const [now, set] = useState(Date.now())
  useEffect(() => {
    const id = setInterval(() => set(Date.now()), 1000)
    return () => clearInterval(id)
  }, [])
  const s = Math.max(0, Math.ceil((Date.parse(until) - now) / 1000))
  return (
    <strong className="timer">
      {s ? 'Còn ' + Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0') : 'Đã hết hạn'}
    </strong>
  )
}
export function Action({ children, go, confirm, kind = '', disabled = false }) {
  const [busy, set] = useState(false)
  const { toast } = useSession()
  return (
    <button
      type="button"
      className={kind}
      disabled={disabled || busy}
      onClick={async () => {
        if (busy || (confirm && !window.confirm(confirm))) return
        set(true)
        try {
          const msg = await go()
          if (typeof msg === 'string') toast(msg)
          await client.invalidateQueries({
            predicate: (q) =>
              !['/config/public', '/services'].includes(q.queryKey[0]) &&
              (q.queryKey[0] !== '/me' || location.pathname === '/profile'),
          })
        } catch (err) {
          toast(err.message, true)
        } finally {
          set(false)
        }
      }}
    >
      {busy ? 'Đang xử lý…' : children}
    </button>
  )
}
export function Empty({ children = 'Chưa có dữ liệu' }) {
  return <p className="empty">{children}</p>
}
export function CTA({ to, children }) {
  return (
    <Link className="btn" to={to}>
      {children}
      <ArrowRight size={17} />
    </Link>
  )
}
export const form = (e) => Object.fromEntries(new FormData(e.currentTarget))
export function SmartForm({ fields, initial = {}, onSave, submit = 'Lưu thay đổi', confirm, children }) {
  const [busy, set] = useState(false),
    [err, fail] = useState('')
  const { toast } = useSession()
  return (
    <form
      className="fields"
      onSubmit={async (e) => {
        e.preventDefault()
        if (busy || (confirm && !window.confirm(confirm))) return
        const data = form(e)
        set(true)
        fail('')
        try {
          for (const [k, t] of Object.entries(fields)) {
            if (t === 'number') data[k] = data[k] === '' ? null : Number(data[k])
            if (t === 'checkbox') data[k] = !!data[k]
            if (k === 'amenities')
              data[k] = data[k]
                .split(',')
                .map((x) => x.trim())
                .filter(Boolean)
          }
          const msg = await onSave(data)
          await client.invalidateQueries({
            predicate: (q) =>
              !['/config/public', '/services'].includes(q.queryKey[0]) &&
              (q.queryKey[0] !== '/me' || location.pathname === '/profile'),
          })
          if (typeof msg === 'string') toast(msg)
        } catch (error) {
          fail(error.message)
        } finally {
          set(false)
        }
      }}
    >
      {Object.entries(fields).map(([k, t]) => {
        let v = initial[k] ?? ''
        if (t === 'date') v = v.slice(0, 10)
        if (k === 'amenities' && typeof v === 'string' && v.startsWith('[')) v = JSON.parse(v).join(', ')
        return (
          <label key={k}>
            {labels[k] || k}
            {Array.isArray(t) ? (
              <select name={k} defaultValue={v}>
                {t.map((x) => (
                  <option key={x} value={x}>
                    {vn(x)}
                  </option>
                ))}
              </select>
            ) : t === 'checkbox' ? (
              <input name={k} type="checkbox" defaultChecked={!!v} />
            ) : (
              <input
                name={k}
                type={t}
                defaultValue={v}
                required={!['type_id', 'reply', 'note'].includes(k)}
                minLength={t === 'password' ? 12 : undefined}
              />
            )}
          </label>
        )
      })}
      {children}
      {err && (
        <p role="alert" className="error full">
          {err}
        </p>
      )}
      <button disabled={busy}>{busy ? 'Đang lưu…' : submit}</button>
    </form>
  )
}

let verifying
export function verifyAgain() {
  if (verifying) return verifying
  verifying = new Promise((resolve, reject) => {
    const dialog = document.createElement('dialog')
    dialog.className = 'reauth'
    const form = document.createElement('form')
    form.className = 'stack'
    const heading = document.createElement('h3')
    heading.textContent = 'Xác thực lại'
    const label = document.createElement('label')
    label.textContent = 'Mật khẩu hiện tại'
    const password = document.createElement('input')
    password.type = 'password'
    password.required = true
    password.autocomplete = 'current-password'
    const status = document.createElement('p')
    status.role = 'alert'
    const ok = document.createElement('button')
    ok.textContent = 'Xác nhận'
    const cancel = document.createElement('button')
    cancel.textContent = 'Hủy'
    cancel.className = 'light'
    cancel.type = 'button'
    cancel.onclick = () => dialog.close()
    label.append(password)
    form.append(heading, label, status, ok, cancel)
    dialog.append(form)
    document.body.append(dialog)
    dialog.onclose = () => {
      dialog.remove()
      reject(Error('Đã hủy xác thực'))
    }
    form.onsubmit = async (e) => {
      e.preventDefault()
      ok.disabled = true
      try {
        await call('/auth/reauth', { password: password.value })
        resolve()
        dialog.close()
      } catch (error) {
        status.textContent = error.message
        password.value = ''
        password.focus()
      } finally {
        ok.disabled = false
      }
    }
    dialog.showModal()
  }).finally(() => {
    verifying = null
  })
  return verifying
}
export async function downloadFile(path, filename) {
  let blob
  if (path === '/me/export') {
    const data = await call(path, {})
    blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
  } else {
    const result = await fetch('/api/v1' + path)
    if (!result.ok) {
      const data = await result.json()
      if (data.error.code === 'REAUTH_REQUIRED') {
        await verifyAgain()
        return downloadFile(path, filename)
      }
      throw Error(data.error.message)
    }
    blob = await result.blob()
  }
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = filename
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 30000)
}
