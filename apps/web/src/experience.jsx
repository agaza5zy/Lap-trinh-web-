import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Action, Load, call, useData, client, time, Timer } from './lib'

const path = '/experience'
export const qrLabels = {
  CREATED: 'Chờ chuyển khoản',
  REPORTED: 'Chờ Admin đối soát',
  RECEIVED: 'Đã xác nhận nhận tiền',
  REFUNDED: 'Đã ghi nhận hoàn tiền',
  REJECTED: 'Không xác nhận được giao dịch',
}
const labels = qrLabels
const channel = { BIDV: 'BIDV – VietQR', MOMO: 'Ví MoMo' }
export function Experience() {
  const [token] = useState(() => localStorage.getItem('vnhotel-experience-token') || '')
  const [row, setRow] = useState(null)
  return (
    <div className="wrap section checkout">
      <h1>Lịch sử chuyển khoản cũ</h1>
      <p>Không tạo giao dịch tại đây. Thanh toán mới được thực hiện theo từng đơn.</p>
      <Link to="/my-bookings">Đơn của tôi</Link>
      {token && (
        <Action go={async () => setRow(await call(path + '/status', { token }))}>
          Kiểm tra giao dịch cũ
        </Action>
      )}
      {row && (
        <div className="panel stack">
          <b>
            {row.code} · {labels[row.status]}
          </b>
          {row.status === 'CREATED' && (
            <Action
              confirm="Bạn đã chuyển tiền trước đây?"
              go={async () => setRow(await call(path + '/report', { token }))}
            >
              Báo đã chuyển trước đây
            </Action>
          )}
        </div>
      )}
    </div>
  )
}
export function BookingQRPanel({ booking }) {
  const url = '/bookings/' + booking
  const data = useData(url + '/qr-payment', 10000)
  const [choice, setChoice] = useState('BIDV')
  const [consent, setConsent] = useState(false)
  return (
    <div className="stack">
      <h2>Thanh toán đơn · 5.000 ₫</h2>
      <p className="demo-warning">
        <strong>Khoản kiểm thử đồ án, không phải dịch vụ lưu trú.</strong> Chuyển tiền thật vào tài khoản
        cá nhân; chủ tài khoản đối soát và hoàn lại thủ công. Không chuyển giá phòng.
      </p>
      <Load data={data}>
        {(c) => {
          const row = c.transfer
          return (
            <>
              {!c.enabled && <p>Đang tạm dừng nhận chuyển khoản mới. Không chuyển tiền.</p>}
              {c.canStart && (
                <>
                  <Timer until={c.expiresAt} />
                  <label>
                    Phương thức
                    <select value={choice} onChange={(e) => setChoice(e.target.value)}>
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
                    Tôi đồng ý chuyển đúng 5.000 ₫ để kiểm thử đồ án, được đối soát và hoàn thủ công,
                    không đặt phòng thật.
                  </label>
                  <Action
                    disabled={!consent}
                    go={async () => {
                      await call(url + '/qr-payment', { method: choice, consent: true })
                      await data.refetch()
                    }}
                  >
                    Hiển thị QR thanh toán
                  </Action>
                </>
              )}
              {!row && !c.canStart && (
                <p>
                  Đơn không thể bắt đầu thanh toán. Kiểm tra trạng thái hoặc tạo đơn mới khi chức năng
                  được bật.
                </p>
              )}
              {row && (
                <>
                  <p className="pill">{labels[row.status]}</p>
                  <div className="line">
                    Phương thức <b>{channel[row.method]}</b>
                  </div>
                  <div className="line">
                    Mã chuyển khoản <b>{row.code}</b>
                  </div>
                  {c.canShowQR && (
                    <>
                      <Timer until={c.expiresAt} />
                      <img
                        className="qr"
                        style={{ width: 'min(100%,360px)', height: 'auto', objectFit: 'contain' }}
                        src={'/api/v1' + url + '/qr-image'}
                        alt={'QR nhận tiền thật ' + channel[row.method]}
                      />
                      <p>
                        Kiểm tra người nhận THÂN NGỌC HẢI, nhập đúng 5.000 ₫ và nội dung{' '}
                        <b>{row.code}</b>. Chỉ chuyển một lần; không chuyển nếu người nhận hoặc số tiền
                        khác.
                      </p>
                      <Action go={async () => navigator.clipboard.writeText(row.code)}>
                        Sao chép nội dung chuyển khoản
                      </Action>
                    </>
                  )}
                  {row.status === 'CREATED' && (
                    <>
                      {!c.canShowQR && (
                        <p>Không chuyển thêm tiền. Chỉ báo nếu đã thực sự chuyển trước đó.</p>
                      )}
                      <Action
                        confirm="Bạn đã chuyển khoản thật? Nút này không xác nhận tiền đã nhận."
                        go={async () => {
                          await call(url + '/qr-report', { confirm: true })
                          await data.refetch()
                        }}
                      >
                        Tôi đã chuyển khoản
                      </Action>
                    </>
                  )}
                  {row.status === 'REPORTED' && (
                    <p>Admin sẽ kiểm tra tiền thực nhận. Không chuyển lại.</p>
                  )}
                  {row.status === 'RECEIVED' && (
                    <p>
                      {c.bookingStatus === 'CONFIRMED'
                        ? 'Admin đã nhận 5.000 ₫ và xác nhận đơn đồ án.'
                        : 'Admin đã nhận 5.000 ₫ nhưng đơn không còn hiệu lực; liên hệ để hoàn thủ công.'}
                    </p>
                  )}
                  {row.status === 'REFUNDED' && <p>Admin đã ghi nhận hoàn tiền thủ công.</p>}
                </>
              )}
              <Action
                kind="light"
                go={async () => {
                  await data.refetch()
                }}
              >
                Cập nhật trạng thái
              </Action>
              <small>Không nhập mật khẩu ngân hàng, OTP hoặc số thẻ tại website.</small>
            </>
          )
        }}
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
  const [amounts, setAmounts] = useState({})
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
      <h1>Đối soát thanh toán QR</h1>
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
                  {time(r.created_at)} · 5.000 ₫ ·{' '}
                  {r.is_booking_payment ? 'Thanh toán đơn mới' : 'Lượt trải nghiệm cũ'}{' '}
                  {r.booking_id ? ' · Đơn ' + (r.booking_code || '#' + r.booking_id) : ''}
                </small>
                {r.booking_id && (
                  <Link to={'/my-bookings/' + r.booking_id}>Xem đơn · {r.booking_status}</Link>
                )}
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
                    <label>
                      Số tiền thực tế đối chiếu (VND)
                      <input
                        type="number"
                        min="0"
                        step="1"
                        value={amounts[r.id] || ''}
                        onChange={(e) => setAmounts((x) => ({ ...x, [r.id]: e.target.value }))}
                      />
                    </label>
                    <Action
                      disabled={(refs[r.id] || '').trim().length < 3 || Number(amounts[r.id]) !== 5000}
                      confirm={
                        r.status === 'RECEIVED'
                          ? 'Bạn đã thực sự hoàn đúng 5.000 ₫ cho người đã chuyển?'
                          : 'Bạn đã kiểm tra tiền thực vào tài khoản, đúng 5.000 ₫ và mã chuyển khoản?'
                      }
                      go={async () => {
                        await call('/admin/experience/transfers/' + r.id, {
                          action: r.status === 'RECEIVED' ? 'refund' : 'receive',
                          reference: refs[r.id],
                          amount: Number(amounts[r.id]),
                          confirm: true,
                        })
                        setRefs((x) => ({ ...x, [r.id]: '' }))
                        setAmounts((x) => ({ ...x, [r.id]: '' }))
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
