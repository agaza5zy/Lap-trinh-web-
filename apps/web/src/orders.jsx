import { useState, useEffect } from 'react'
import { ExperiencePanel } from './experience'
import {
  CreditCard,
  Smartphone,
  ScanLine,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Clock,
} from 'lucide-react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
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
  Timer,
  CTA,
  vn,
} from './lib'
export function Orders() {
  const [page, set] = useState(1),
    [search, find] = useState(''),
    { user } = useSession()
  const [term, commit] = useState('')
  useEffect(() => {
    const t = setTimeout(() => {
      set(1)
      commit(search)
    }, 320)
    return () => clearTimeout(t)
  }, [search])
  const data = useData('/bookings?pageSize=50&page=' + page + '&search=' + encodeURIComponent(term))
  return (
    <div className="wrap section">
      <div className="heading">
        <h1>{user.role === 'CUSTOMER' ? 'Đơn của tôi' : 'Danh sách đơn'}</h1>
        <CTA to="/rooms">Đặt phòng</CTA>
      </div>
      <input
        type="search"
        placeholder="Tìm tất cả đơn theo mã, tên, điện thoại, phòng…"
        value={search}
        onChange={(e) => find(e.target.value)}
      />
      <Load data={data}>
        {({ items, total }) => {
          const rows = items
          return (
            <>
              {rows.length ? (
                rows.map((b) => (
                  <Link key={b.id} className="panel order" to={'/my-bookings/' + b.id}>
                    <div>
                      <small>
                        {b.code} · {b.guest_name}
                      </small>
                      <h3>
                        {b.name} · {b.roomNumber}
                      </h3>
                    </div>
                    <span>
                      {date(b.checkIn)} – {date(b.checkOut)}
                    </span>
                    <b>{money(b.total)}</b>
                    <span className="pill">{vn(b.status)}</span>
                  </Link>
                ))
              ) : (
                <Empty />
              )}
              <div className="filters">
                <button disabled={page === 1} onClick={() => set(page - 1)}>
                  Trước
                </button>
                {page}
                <button disabled={page * 50 >= total} onClick={() => set(page + 1)}>
                  Sau
                </button>
              </div>
            </>
          )
        }}
      </Load>
    </div>
  )
}
const paymentChannels = {
  BANK_QR: { title: 'Chuyển khoản ngân hàng', detail: 'BIDV / QR', icon: ScanLine, theme: 'bank' },
  MOMO: { title: 'Ví MoMo', detail: 'Ví điện tử / QR', icon: Smartphone, theme: 'wallet' },
  VNPAY: { title: 'VNPAY', detail: 'Cổng ngân hàng mô phỏng', icon: CreditCard, theme: 'gateway' },
}
function PaymentMethod({ method, children }) {
  const channel = paymentChannels[method]
  const Icon = channel?.icon || CreditCard
  return (
    <div className={'payment-method ' + (channel?.theme || 'bank')}>
      <Icon size={26} />
      <div>
        <strong>{channel?.title || vn(method)}</strong>
        <small>{channel?.detail}</small>
      </div>
      {children}
    </div>
  )
}
export function Payment() {
  const { user } = useSession()
  const [params] = useSearchParams()
  // Preserve legacy staff operations, but customer checkout never creates or displays mock payments.
  if (user.role !== 'CUSTOMER' && params.has('id')) return <StaffPayment />
  return <CustomerQRPayment key={params.toString()} />
}
function CustomerQRPayment() {
  const [params] = useSearchParams()
  const legacyId = Number(params.get('id'))
  const bookingId = Number(params.get('booking'))
  const validId = (n) => Number.isSafeInteger(n) && n > 0
  const legacy = validId(legacyId)
  const data = useData(
    legacy ? '/payments/' + legacyId : validId(bookingId) ? '/bookings/' + bookingId : null,
  )
  return (
    <div className="wrap section checkout">
      <ol className="checkout-steps">
        <li>1. Thông tin khách</li>
        <li>2. Chọn thanh toán</li>
        <li aria-current="step">3. Xác nhận giao dịch</li>
      </ol>
      <h1>Chuyển khoản QR</h1>
      {legacy || validId(bookingId) ? (
        <Load data={data}>
          {(b) => {
            const booking = Number(legacy ? b.bookingId : b.id)
            if (!validId(booking)) return <Empty>Không tìm thấy đơn.</Empty>
            return (
              <div className="split payment-layout">
                <section className="panel payment-main stack">
                  <ExperiencePanel
                    key={booking}
                    booking={booking}
                    initialMethod={legacy && b.method === 'MOMO' ? 'MOMO' : 'BIDV'}
                    embedded
                  />
                  <Link to={'/my-bookings/' + booking}>← Quay lại chi tiết đơn</Link>
                </section>
                <aside className="panel stickyBox payment-summary">
                  <small>Mã đơn tham chiếu</small>
                  <h3>{b.code}</h3>
                  <small>Khoản chuyển tự nguyện</small>
                  <div className="payment-amount">5.000 ₫</div>
                  <p>Chỉ chuyển một lần. Chủ tài khoản đối soát và hoàn tiền thủ công.</p>
                  <p className="demo-warning">Đồ án học tập, không cung cấp lưu trú thật.</p>
                </aside>
              </div>
            )
          }}
        </Load>
      ) : (
        <CTA to="/my-bookings">Chọn đơn của tôi</CTA>
      )}
    </div>
  )
}
function StaffPayment() {
  const [params] = useSearchParams()
  const id = params.get('id'),
    path = '/payments/' + Number(id)
  const data = useData(path, (q) => (q.state.data?.status === 'PENDING' ? 5000 : false))
  const [bank, setBank] = useState('')
  const [processing, setProcessing] = useState(false)
  return (
    <div className="wrap section checkout">
      <ol className="checkout-steps">
        <li>1. Thông tin khách</li>
        <li>2. Chọn thanh toán</li>
        <li aria-current="step">3. Xác nhận giao dịch</li>
      </ol>
      <Load data={data}>
        {(p) => {
          const pending = p.status === 'PENDING',
            success = p.status === 'SUCCEEDED'
          const channel = paymentChannels[p.method]
          return (
            <div className="split payment-layout">
              <section className="panel payment-main stack">
                <PaymentMethod method={p.method} />
                {pending ? (
                  <>
                    <div className="payment-title">
                      <h2>Thanh toán phòng mô phỏng</h2>
                      <Timer until={p.expiresAt} />
                    </div>
                    <div className="mobile-payment-amount">
                      <small>Giá phòng mô phỏng</small>
                      <strong>{money(p.amount)}</strong>
                    </div>
                    <p className="demo-warning">
                      <ShieldCheck size={19} /> Phần mô phỏng này không cần chuyển tiền.
                    </p>
                    {p.method === 'VNPAY' && (
                      <label>
                        Ngân hàng (chỉ minh họa)
                        <select value={bank} onChange={(e) => setBank(e.target.value)}>
                          <option value="">Chọn ngân hàng mô phỏng</option>
                          <option>Ngân hàng A (demo)</option>
                          <option>Ngân hàng B (demo)</option>
                          <option>Ngân hàng C (demo)</option>
                        </select>
                      </label>
                    )}
                    {p.qr && (
                      <div className="payment-qr">
                        <img
                          className="qr"
                          src={p.qr}
                          alt="QR thử nghiệm, không có thông tin chuyển tiền"
                        />
                        <span>DEMO · KHÔNG CÓ GIÁ TRỊ THANH TOÁN</span>
                      </div>
                    )}
                    {
                      <div className="payment-instructions">
                        <h3>
                          {p.method === 'BANK_QR'
                            ? 'Thông tin chuyển khoản thử'
                            : 'Thông tin giao dịch thử'}
                        </h3>
                        <div className="line">
                          Đơn vị nhận <b>VNHOTEL DEMO</b>
                        </div>
                        <div className="line">
                          Mã đơn <b>{p.code}</b>
                        </div>
                        <div className="line">
                          Số tiền <b>{money(p.amount)}</b>
                        </div>
                        <small>
                          Không có số tài khoản thật. Mã QR chỉ chứa mã tham chiếu thử nghiệm.
                        </small>
                      </div>
                    }
                    <Action
                      disabled={processing || (p.method === 'VNPAY' && !bank)}
                      go={async () => {
                        setProcessing(true)
                        try {
                          await call('/demo' + path + '/action', { scenario: 'SUCCESS' })
                          await data.refetch()
                        } finally {
                          setProcessing(false)
                        }
                      }}
                    >
                      Mô phỏng thành công
                    </Action>
                    <details className="simulation-controls">
                      <summary>Kiểm thử tình huống khác</summary>
                      {['FAILURE', 'CANCEL', 'PENDING'].map((scenario) => (
                        <Action
                          key={scenario}
                          kind="light"
                          disabled={processing}
                          go={async () => {
                            setProcessing(true)
                            try {
                              await call('/demo' + path + '/action', { scenario })
                              await data.refetch()
                            } finally {
                              setProcessing(false)
                            }
                          }}
                        >
                          {
                            {
                              FAILURE: 'Mô phỏng thất bại',
                              CANCEL: 'Mô phỏng hủy',
                              PENDING: 'Mô phỏng chờ',
                            }[scenario]
                          }
                        </Action>
                      ))}
                    </details>
                  </>
                ) : (
                  <>
                    <div className={'payment-result ' + (success ? 'success' : 'failure')} role="status">
                      {success ? (
                        <CheckCircle2 size={64} />
                      ) : p.status === 'EXPIRED' ? (
                        <Clock size={64} />
                      ) : (
                        <AlertCircle size={64} />
                      )}
                      <h2>
                        {success
                          ? 'Thanh toán mô phỏng thành công'
                          : p.status === 'EXPIRED'
                            ? 'Giao dịch đã hết hạn'
                            : 'Thanh toán không thành công'}
                      </h2>
                      <p>
                        {success && p.bookingStatus === 'CONFIRMED'
                          ? 'Đặt phòng mô phỏng của bạn đã được xác nhận.'
                          : 'Kiểm tra trạng thái đơn bên dưới để biết bước tiếp theo.'}
                      </p>
                    </div>
                    <div className="line">
                      Trạng thái đơn <b>{vn(p.bookingStatus)}</b>
                    </div>
                    <div className="line">
                      Thời gian ghi nhận <b>{time(p.paidAt)}</b>
                    </div>
                    <CTA to={'/my-bookings/' + p.bookingId}>
                      {success ? 'Xem phiếu đặt phòng' : 'Quay lại đơn và thử lại nếu còn hạn'}
                    </CTA>
                  </>
                )}
                {pending && <Link to={'/my-bookings/' + p.bookingId}>← Quay lại chi tiết đơn</Link>}
              </section>
              <aside className="panel stickyBox payment-summary">
                <span className="eyebrow">TÓM TẮT ĐƠN MÔ PHỎNG</span>
                <h3>{p.code}</h3>
                <div className="line">
                  Kênh <b>{channel?.title || vn(p.method)}</b>
                </div>
                <div className="line">
                  Trạng thái <span className="pill">{vn(p.status)}</span>
                </div>
                <hr />
                <small>Tổng giá phòng mô phỏng</small>
                <div className="payment-amount">{money(p.amount)}</div>
                <small>Mã tham chiếu</small>
                <p className="reference">{p.reference}</p>
                <p className="demo-warning">
                  Giá phòng chỉ dùng để mô phỏng, không phải số tiền chuyển thật.
                </p>
              </aside>
            </div>
          )
        }}
      </Load>
    </div>
  )
}
function Cancel({ url, staff }) {
  const [preview, set] = useState(null)
  return (
    <div className="panel">
      <h3>Hủy đặt phòng</h3>
      {!staff && (
        <small>Hủy đơn đồ án không hoàn khoản QR. Khoản 5.000 ₫ được chủ tài khoản hoàn riêng.</small>
      )}
      <div className="filters">
        {(staff ? [false, true] : [false]).map((hotel) => (
          <Action
            key={String(hotel)}
            kind="light"
            go={async () => set({ ...(await call(url + '/cancel-preview', { hotel })), hotel })}
          >
            {hotel ? 'Khách sạn hủy' : 'Xem trước tiền hoàn'}
          </Action>
        ))}
      </div>
      {preview && (
        <>
          <p>
            Đề nghị hoàn {preview.percent}% · {money(preview.refundAmount)}. Admin sẽ duyệt riêng.
          </p>
          <SmartForm
            fields={{ reason: 'text' }}
            submit="Xác nhận hủy"
            confirm="Hủy đơn và giải phóng phòng?"
            onSave={async (d) => {
              await call(url + '/cancel', { ...d, hotel: preview.hotel })
              return 'Đã hủy đơn'
            }}
          />
        </>
      )}
    </div>
  )
}
function Change({ b, url, staff }) {
  const [preview, set] = useState(null)
  return (
    <details className="panel">
      <summary>Đổi lịch / gia hạn</summary>
      <SmartForm
        fields={{ checkIn: 'date', checkOut: 'date' }}
        initial={b}
        submit="Tính chênh lệch"
        onSave={async (d) => set({ ...(await call(url + '/change-preview', d)), ...d })}
      />
      {preview && (
        <>
          <p>
            {date(preview.checkIn)} – {date(preview.checkOut)} · Tổng mới {money(preview.total)} · Chênh
            lệch {money(preview.difference)}
          </p>
          <SmartForm
            fields={{
              reason: 'text',
              ...(preview.difference > 0
                ? {
                    method: staff
                      ? ['CASH']
                      : ['MOMO', 'BANK_QR', 'VNPAY'].filter(
                          (k) => JSON.parse(b.policy_snapshot)[k] !== false,
                        ),
                  }
                : {}),
            }}
            submit={preview.difference > 0 ? 'Mô phỏng trả thêm và đổi ngày' : 'Xác nhận đổi ngày'}
            confirm="Xác nhận thay đổi?"
            onSave={async (d) => {
              await call(url + '/change', {
                ...d,
                checkIn: preview.checkIn,
                checkOut: preview.checkOut,
                expectedTotal: preview.total,
              })
              set(null)
              return 'Đã đổi lịch'
            }}
          />
        </>
      )}
    </details>
  )
}
function Desk({ b, url }) {
  const services = useData('/services'),
    [service, pick] = useState(0),
    [qty, set] = useState(1)
  const staying = b.status === 'CHECKED_IN',
    balance = b.total - b.paid
  return (
    <div className="panel stack">
      <h3>Nghiệp vụ quầy</h3>
      {!staying && (
        <SmartForm
          fields={{
            ...Object.fromEntries(
              Array.from({ length: b.guest_count }, (_, i) => ['Khách ' + (i + 1), 'text']),
            ),
            reason: 'text',
          }}
          initial={{ 'Khách 1': b.guest_name, reason: 'Đã đối chiếu tại quầy' }}
          submit="Nhận phòng"
          onSave={async (d) => {
            const { reason, ...people } = d
            await call(url + '/checkin', {
              reason,
              guests: Object.values(people).map((name) => ({ name, verified: true })),
            })
            return 'Đã nhận phòng'
          }}
        >
          <label className="row">
            <input type="checkbox" required />
            Đã đối chiếu thông tin thử nghiệm
          </label>
        </SmartForm>
      )}
      {staying && (
        <Load data={services}>
          {({ items }) => (
            <>
              <label>
                Dịch vụ
                <select value={service} onChange={(e) => pick(Number(e.target.value))}>
                  <option value={0}>Chọn dịch vụ</option>
                  {items.map((s) => (
                    <option value={s.id} key={s.id}>
                      {s.name} · {money(s.price)}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Số lượng
                <input
                  type="number"
                  value={qty}
                  min={1}
                  max={100}
                  onChange={(e) => set(+e.target.value)}
                />
              </label>
              <Action
                kind="light"
                disabled={!service}
                go={async () => {
                  await call(url + '/services', { serviceId: service, quantity: qty })
                  return 'Đã thêm dịch vụ'
                }}
              >
                Thêm dịch vụ
              </Action>
            </>
          )}
        </Load>
      )}
      {balance > 0 && (
        <SmartForm
          key={balance}
          fields={{ amount: 'number', method: ['CASH', 'CASH_BANK_DEMO'] }}
          initial={{ amount: balance }}
          submit="Ghi nhận thu mô phỏng"
          confirm="Ghi nhận đã thu mô phỏng?"
          onSave={async (d) => {
            await call(url + '/cash-payments', d)
            return 'Đã ghi nhận'
          }}
        />
      )}
      {staying && (
        <SmartForm
          fields={{ reason: 'text' }}
          initial={{ reason: 'Đã kiểm kê' }}
          submit="Trả phòng"
          confirm="Hoàn tất trả phòng?"
          onSave={async (d) => {
            await call(url + '/checkout', d)
            return 'Đã trả phòng'
          }}
        />
      )}
      <details>
        <summary>Đổi phòng cùng hạng</summary>
        <SmartForm
          fields={{ room_id: 'number', reason: 'text' }}
          onSave={async (d) => {
            await call(url + '/assign-room', { roomId: d.room_id, reason: d.reason })
            return 'Đã đổi phòng'
          }}
        />
      </details>
    </div>
  )
}
export function Order() {
  const { id } = useParams(),
    { user } = useSession(),
    nav = useNavigate()
  const url = '/bookings/' + Number(id),
    data = useData(url, (q) => (q.state.data?.status === 'PENDING_PAYMENT' ? 10000 : false))
  const staff = user.role !== 'CUSTOMER'
  return (
    <div className="wrap section">
      <Link to="/my-bookings">← Danh sách đơn</Link>
      {data.data?.status === 'PENDING_PAYMENT' && (
        <ol className="checkout-steps">
          <li>1. Thông tin khách</li>
          <li aria-current="step">2. Chọn thanh toán</li>
          <li>3. Xác nhận giao dịch</li>
        </ol>
      )}
      <Load data={data}>
        {(b) => {
          const held = b.status === 'PENDING_PAYMENT',
            confirmed = b.status === 'CONFIRMED',
            staying = b.status === 'CHECKED_IN',
            pending = b.payments.find((p) => p.status === 'PENDING')
          return (
            <div className="split">
              <div>
                <div className="panel">
                  <span className="eyebrow">VNHOTEL · ĐÀ LẠT</span>
                  <h3>{staff ? 'Phiếu xác nhận đặt phòng · Mô phỏng' : 'Thông tin đơn đồ án'}</h3>
                  <h2>{b.code}</h2>
                  <span className="pill">{vn(b.status)}</span>
                  <h3>
                    {b.name} · Phòng {b.roomNumber}
                  </h3>
                  <p>
                    {b.guest_name} · {b.guest_phone} · {b.guest_count} khách
                  </p>
                  <p>
                    {date(b.checkIn)} – {date(b.checkOut)}
                  </p>
                  <p>{b.note}</p>
                  <hr />
                  <div className="line">
                    Số đêm{' '}
                    <b>{Math.round((Date.parse(b.checkOut) - Date.parse(b.checkIn)) / 86400000)}</b>
                  </div>
                  <div className="line">
                    Tiền phòng <b>{money(b.subtotal)}</b>
                  </div>
                  <div className="line">
                    Ưu đãi <b>−{money(b.discount)}</b>
                  </div>
                  {b.services.map((s, i) => (
                    <div className="line" key={i}>
                      {s.name} × {s.quantity}
                      <b>{money(s.unit_price * s.quantity)}</b>
                    </div>
                  ))}
                  <h3 className="line">
                    {staff ? 'Tổng tiền' : 'Giá phòng tham khảo (không thu)'}{' '}
                    <span>{money(b.total)}</span>
                  </h3>
                  {staff && (
                    <>
                      <div className="line">
                        Đã thanh toán <b>{money(b.paid)}</b>
                      </div>
                      {(confirmed || staying) && <p>Còn thiếu {money(b.total - b.paid)}</p>}
                      {b.payments.map((p) => (
                        <p key={p.id}>
                          #{p.id} · {vn(p.method)} · {money(p.amount)} · {vn(p.status)} ·{' '}
                          {time(p.paid_at)}
                        </p>
                      ))}
                      {b.refunds.map((f) => (
                        <p key={f.id}>
                          Hoàn #{f.id} · {money(f.amount)} · {vn(f.status)}
                        </p>
                      ))}
                    </>
                  )}
                  <button className="light" onClick={() => window.print()}>
                    In phiếu / lưu PDF
                  </button>
                </div>
                <details className="panel">
                  <summary>Lịch sử đơn</summary>
                  {b.history.map((h, i) => (
                    <p key={i}>
                      {time(h.changed_at)} · {vn(h.to_status)} · {h.reason}
                    </p>
                  ))}
                </details>
                {(confirmed || (staying && staff)) && <Change b={b} staff={staff} url={url} />}
              </div>
              <aside>
                {!staff && (
                  <div className="panel stack">
                    <h3>Chuyển khoản QR</h3>
                    <p>
                      Trải nghiệm tự nguyện 5.000 ₫ qua BIDV hoặc MoMo; được đối soát và hoàn thủ công.
                    </p>
                    <CTA to={'/payment/result?booking=' + b.id}>Chuyển khoản / kiểm tra trạng thái</CTA>
                    <small>
                      Đơn đồ án giữ phòng tạm thời rồi có thể hết hạn. Khoản chuyển 5.000 ₫ được theo dõi
                      riêng, không xác nhận lưu trú.
                    </small>
                  </div>
                )}
                {staff && held && (
                  <div className="panel stack">
                    <h3>Chọn phương thức thanh toán</h3>
                    <p>Đơn được giữ tạm thời. Chọn một kênh thử nghiệm để tiếp tục.</p>
                    <Timer until={b.expiresAt} />
                    {pending ? (
                      <CTA to={'/payment/result?id=' + pending.id}>Tiếp tục thanh toán</CTA>
                    ) : (
                      b.paymentOptions.map((x) => (
                        <div key={x.method} className="payment-choice">
                          <PaymentMethod method={x.method} />
                          <Action
                            key={x.method}
                            go={async () => {
                              const p = await call(url + '/payments', {
                                method: x.method,
                                provider: 'mock',
                              })
                              nav(p.payUrl)
                            }}
                          >
                            {x.label}
                          </Action>
                        </div>
                      ))
                    )}
                  </div>
                )}
                {staff && (confirmed || staying) && <Desk b={b} url={url} />}
                {(held || confirmed) && <Cancel url={url} staff={staff} />}
                {staff && b.payments.some((p) => p.status === 'SUCCEEDED') && (
                  <details className="panel">
                    <summary>Đề nghị hoàn</summary>
                    <SmartForm
                      fields={{ payment_id: 'number', amount: 'number', reason: 'text' }}
                      onSave={async ({ payment_id, ...d }) => {
                        await call('/payments/' + payment_id + '/refunds', d)
                        return 'Đã gửi yêu cầu'
                      }}
                    />
                  </details>
                )}
                {!staff && b.status === 'COMPLETED' && (
                  <div className="panel">
                    <h3>Đánh giá kỳ nghỉ</h3>
                    {b.review ? (
                      <>
                        <p className="review-stars" aria-label={b.review.rating + ' trên 5 sao'}>
                          {'★'.repeat(b.review.rating)}
                          {'☆'.repeat(5 - b.review.rating)}
                        </p>
                        <p>{b.review.comment}</p>
                        <small>Bạn đã gửi đánh giá cho kỳ nghỉ này.</small>
                      </>
                    ) : (
                      <SmartForm
                        fields={{ rating: [5, 4, 3, 2, 1], comment: 'text' }}
                        submit="Gửi đánh giá"
                        onSave={async (d) => {
                          await call(url + '/reviews', d)
                          return 'Cảm ơn đánh giá của bạn'
                        }}
                      />
                    )}
                  </div>
                )}
                {!staff && !held && !confirmed && (
                  <CTA to={'/rooms?checkIn=' + day(1) + '&checkOut=' + day(2)}>Tìm phòng khác</CTA>
                )}
              </aside>
            </div>
          )
        }}
      </Load>
    </div>
  )
}
