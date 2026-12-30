import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Action, Load, call, useData, client, time } from './lib'

const path = '/experience'
const labels = {
  CREATED: 'Chờ chuyển khoản',
  REPORTED: 'Đã báo chuyển khoản – chờ Admin',
  RECEIVED: 'Admin đã xác nhận nhận tiền',
  REFUNDED: 'Admin đã ghi nhận hoàn tiền',
  REJECTED: 'Không xác nhận được giao dịch',
}
const channel = { BIDV: 'BIDV – VietQR', MOMO: 'Ví MoMo' }
const newToken = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(32)), (x) => x.toString(16).padStart(2, '0')).join('')
const localKey = 'vnhotel-experience-token'
export function Experience() {
  const [params] = useSearchParams()
  const booking = Number(params.get('booking')) || undefined
  return (
    <div className="wrap section checkout">
      <h1>Trải nghiệm chuyển khoản QR</h1>
      <ExperiencePanel key={booking || 'standalone'} booking={booking} />
    </div>
  )
}
export function ExperiencePanel({ booking, initialMethod = 'BIDV', embedded = false }) {
  const config = useData(path + '/config')
  const [token, setToken] = useState(() => localStorage.getItem(localKey) || '')
  const [row, setRow] = useState(null)
  const [choice, setChoice] = useState(initialMethod)
  const [consent, setConsent] = useState(false)
  async function refresh() {
    setRow(await call(path + '/status', { token }))
  }
  return (
    <div className="panel stack">
      {embedded && <h2>Chuyển khoản trải nghiệm thật · 5.000 ₫</h2>}
      <p className="demo-warning">
        <strong>Đồ án sinh viên — không phải dịch vụ lưu trú thật.</strong> Khoản 5.000 ₫ là tiền chuyển
        khoản trải nghiệm tự nguyện, không phải giá phòng. Chủ tài khoản sẽ đối soát và hoàn lại thủ
        công. Không có dịch vụ tự động hoàn tiền.
      </p>
      <p>
        Đơn đặt phòng mô phỏng và doanh thu mô phỏng không bị thay đổi bởi khoản này. Bạn có thể trải
        nghiệm đặt phòng mà không chuyển tiền.
      </p>
      {booking && !embedded && (
        <Link to={'/my-bookings/' + booking}>Quay lại đơn đặt phòng mô phỏng</Link>
      )}
      <Load data={config}>
        {(c) => (
          <>
            {!c.enabled && <p>Chức năng chuyển khoản hiện đang tắt. Không chuyển tiền.</p>}
            {!row && token && <Action go={refresh}>Kiểm tra lượt trải nghiệm đã tạo</Action>}
            {!row && !token && c.enabled && (
              <>
                <label>
                  Phương thức chuyển khoản
                  <select
                    value={choice}
                    onChange={(e) => setChoice(e.target.value)}
                    disabled={Boolean(token)}
                  >
                    {Object.entries(channel).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="line">
                  <input
                    type="checkbox"
                    checked={consent}
                    onChange={(e) => setConsent(e.target.checked)}
                  />{' '}
                  Tôi hiểu đây là chuyển tiền thật 5.000 ₫ vào tài khoản cá nhân, được đối soát và hoàn
                  thủ công; không đặt phòng thật.
                </label>
                {!token && (
                  <Action
                    disabled={!consent}
                    go={async () => {
                      const t = newToken()
                      const result = await call(path + '/create', {
                        method: choice,
                        token: t,
                        consent: true,
                        ...(booking ? { bookingId: booking } : {}),
                      })
                      localStorage.setItem(localKey, t)
                      setToken(t)
                      setRow(result)
                    }}
                  >
                    Hiển thị QR nhận tiền thật · 5.000 ₫
                  </Action>
                )}
              </>
            )}
            {row && booking && Number(row.booking_id) !== booking ? (
              <>
                <p>
                  Bạn đã có lượt trải nghiệm khác trên trình duyệt này. QR của lượt đó không được hiển
                  thị cho đơn hiện tại.
                </p>
                <Link to="/experience">Xem và xử lý lượt trải nghiệm trước</Link>
              </>
            ) : (
              row && (
                <>
                  <h2>{row.code}</h2>
                  <p className="pill">{labels[row.status]}</p>
                  <div className="line">
                    Phương thức <b>{channel[row.method]}</b>
                  </div>
                  <div className="line">
                    Người nhận <b>THÂN NGỌC HẢI</b>
                  </div>
                  <div className="line">
                    Số tiền chuyển thật <b>5.000 ₫</b>
                  </div>
                  {row.status === 'CREATED' && c.enabled && (
                    <>
                      <img
                        className="qr"
                        style={{ width: 'min(100%,360px)', height: 'auto', objectFit: 'contain' }}
                        src={'/api/v1/experience/qr/' + row.method}
                        alt={'QR nhận tiền thật ' + channel[row.method]}
                      />
                      <p>
                        Quét QR, kiểm tra người nhận <strong>THÂN NGỌC HẢI</strong>, nhập đúng 5.000 ₫ và
                        nội dung <strong>{row.code}</strong>. Không chuyển nếu ứng dụng báo người nhận
                        khác hoặc số tiền khác. Chỉ chuyển một lần.
                      </p>
                      <Action go={async () => navigator.clipboard.writeText(row.code)}>
                        Sao chép nội dung chuyển khoản
                      </Action>
                      <Action
                        confirm="Bạn đã thực sự chuyển khoản? Nút này chỉ báo Admin, không chứng minh đã nhận tiền."
                        go={async () => setRow(await call(path + '/report', { token }))}
                      >
                        Tôi đã chuyển khoản
                      </Action>
                    </>
                  )}
                  {row.status === 'CREATED' && !c.enabled && (
                    <>
                      <p>Đã tắt nhận chuyển khoản mới. Nếu đã chuyển trước khi tắt, báo Admin.</p>
                      <Action
                        confirm="Bạn đã chuyển trước khi tắt?"
                        go={async () => setRow(await call(path + '/report', { token }))}
                      >
                        Tôi đã chuyển khoản trước đó
                      </Action>
                    </>
                  )}
                  <Action go={refresh}>Cập nhật trạng thái</Action>
                  {['REFUNDED', 'REJECTED'].includes(row.status) && (
                    <Action
                      go={async () => {
                        localStorage.removeItem(localKey)
                        setToken('')
                        setRow(null)
                        setConsent(false)
                      }}
                    >
                      Tạo lượt mới
                    </Action>
                  )}
                  <p>
                    <small>
                      Giữ mã lượt trải nghiệm để liên hệ người tổ chức. Không nhập thông tin đăng nhập
                      ngân hàng, OTP hoặc số thẻ tại đây.
                    </small>
                  </p>
                </>
              )
            )}
          </>
        )}
      </Load>
    </div>
  )
}
export function ExperienceAdmin() {
  const cfg = useData('/admin/experience/config')
  const [page, setPage] = useState(1)
  const data = useData('/admin/experience/transfers?page=' + page)
  const [images, setImages] = useState({})
  const [refs, setRefs] = useState({})
  const [reasons, setReasons] = useState({})
  async function upload(m) {
    const file = images[m]
    const { token } = await call('/auth/csrf')
    const res = await fetch('/api/v1/admin/experience/qr/' + m, {
      method: 'POST',
      headers: { 'Content-Type': file.type, 'X-CSRF-Token': token },
      body: file,
    })
    if (!res.ok) throw Error('Không tải được ảnh. Dùng PNG, JPEG hoặc WebP dưới 2 MB.')
    setImages((x) => ({ ...x, [m]: null }))
    await cfg.refetch()
  }
  return (
    <div className="wrap section">
      <Link to="/admin">← Quản trị</Link>
      <h1>Đối soát chuyển khoản trải nghiệm</h1>
      <p>
        Khoản 5.000 ₫ thực tế, hoàn toàn tách biệt doanh thu khách sạn mô phỏng. Website không kết nối
        ngân hàng và không tự chuyển hoặc hoàn tiền.
      </p>
      <Load data={cfg}>
        {(s) => (
          <div className="panel stack">
            <h2>Cấu hình QR nhận tiền</h2>
            <p>
              Trạng thái: <strong>{s.enabled ? 'Đang công khai QR' : 'Đã tắt'}</strong>. Tải lại QR sẽ tự
              tắt chức năng.
            </p>
            {Object.entries(channel).map(([m, name]) => (
              <div key={m} className="panel stack">
                <strong>
                  {name} · {s[m.toLowerCase()] ? 'Đã có ảnh' : 'Chưa có ảnh'}
                </strong>
                <label>
                  Ảnh QR gốc của bạn
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={(e) => setImages((x) => ({ ...x, [m]: e.target.files[0] }))}
                  />
                </label>
                <Action
                  disabled={!images[m]}
                  confirm="Đây là QR nhận tiền thật của chính bạn? Tải ảnh sẽ tắt nhận tiền cho đến khi bật lại."
                  go={() => upload(m)}
                >
                  Lưu ảnh QR
                </Action>
              </div>
            ))}
            <Action
              disabled={!s.enabled && !(s.bidv && s.momo)}
              confirm={
                s.enabled
                  ? 'Tắt hiển thị QR cho công chúng?'
                  : 'Bạn đã quét thử cả hai ảnh bằng ứng dụng chính thức, xác nhận đúng người nhận và đồng ý công khai QR nhận tiền thật 5.000 ₫?'
              }
              go={async () => {
                await call('/admin/experience/config', { enabled: !s.enabled, confirm: true })
                await cfg.refetch()
                client.invalidateQueries({ queryKey: [path + '/config'] })
              }}
            >
              {s.enabled ? 'Tắt nhận chuyển khoản' : 'Bật nhận chuyển khoản công khai'}
            </Action>
          </div>
        )}
      </Load>
      <h2>Giao dịch</h2>
      <Load data={data}>
        {(rows) => (
          <>
            {!rows.length && <p>Chưa có giao dịch trên trang này.</p>}
            {rows.map((r) => (
              <div className="panel stack" key={r.id}>
                <div className="line">
                  <strong>
                    {r.code} · {channel[r.method]}
                  </strong>
                  <span className="pill">{labels[r.status]}</span>
                </div>
                <small>
                  {time(r.created_at)} · 5.000 ₫ {r.booking_id ? ' · Đơn mô phỏng #' + r.booking_id : ''}
                </small>
                {r.receipt_ref && (
                  <p>
                    Tham chiếu nhận: {r.receipt_ref} · {time(r.received_at)}
                  </p>
                )}
                {r.refund_ref && (
                  <p>
                    Tham chiếu hoàn: {r.refund_ref} · {time(r.refunded_at)}
                  </p>
                )}
                {r.rejection_reason && <p>Lý do: {r.rejection_reason}</p>}
                {['CREATED', 'REPORTED', 'RECEIVED'].includes(r.status) && (
                  <>
                    <label>
                      Mã tham chiếu {r.status === 'RECEIVED' ? 'chuyển khoản hoàn' : 'giao dịch nhận'}{' '}
                      (trên ứng dụng ngân hàng)
                      <input
                        value={refs[r.id] || ''}
                        onChange={(e) => setRefs((x) => ({ ...x, [r.id]: e.target.value }))}
                      />
                    </label>
                    <Action
                      disabled={(refs[r.id] || '').trim().length < 3}
                      confirm={
                        r.status === 'RECEIVED'
                          ? 'Bạn đã thực sự hoàn đúng 5.000 ₫ cho người đã chuyển?'
                          : 'Bạn đã kiểm tra tiền thực vào tài khoản, đúng 5.000 ₫ và mã lượt trải nghiệm?'
                      }
                      go={async () => {
                        await call('/admin/experience/transfers/' + r.id, {
                          action: r.status === 'RECEIVED' ? 'refund' : 'receive',
                          reference: refs[r.id],
                          amount: 5000,
                          confirm: true,
                        })
                        setRefs((x) => ({ ...x, [r.id]: '' }))
                        await data.refetch()
                      }}
                    >
                      {r.status === 'RECEIVED' ? 'Ghi nhận đã hoàn tiền' : 'Xác nhận đã nhận tiền'}
                    </Action>
                  </>
                )}
                {['CREATED', 'REPORTED'].includes(r.status) && (
                  <>
                    <label>
                      Lý do từ chối
                      <input
                        value={reasons[r.id] || ''}
                        onChange={(e) => setReasons((x) => ({ ...x, [r.id]: e.target.value }))}
                      />
                    </label>
                    <Action
                      disabled={(reasons[r.id] || '').trim().length < 3}
                      confirm="Chỉ từ chối sau khi đã đối soát. Nếu đã nhận tiền sai hoặc dư, xử lý hoàn ngoài hệ thống trước."
                      go={async () => {
                        await call('/admin/experience/transfers/' + r.id, {
                          action: 'reject',
                          reason: reasons[r.id],
                          confirm: true,
                        })
                        await data.refetch()
                      }}
                    >
                      Từ chối
                    </Action>
                  </>
                )}
              </div>
            ))}
            <div className="filters">
              <button disabled={page === 1} onClick={() => setPage(page - 1)}>
                Trước
              </button>{' '}
              {page}{' '}
              <button disabled={rows.length < 50} onClick={() => setPage(page + 1)}>
                Sau
              </button>
            </div>
          </>
        )}
      </Load>
    </div>
  )
}
