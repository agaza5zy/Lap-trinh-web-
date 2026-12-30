import { useState, useEffect } from 'react'
import { BookingQRPanel, qrLabels } from './experience'
import { Link, useParams, useSearchParams } from 'react-router-dom'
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
        {user.role === 'CUSTOMER' && <CTA to="/rooms">Đặt phòng</CTA>}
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
                    <b>
                      {b.qr_checkout
                        ? '5.000 ₫ · ' + (qrLabels[b.qr_status] || 'Chưa tạo QR')
                        : money(b.total) + ' · lịch sử'}
                    </b>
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
export function Payment() {
  const [params] = useSearchParams()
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
            if (legacy || !b.qr_checkout)
              return (
                <div className="panel stack">
                  <h2>Đơn / giao dịch lịch sử</h2>
                  <p>
                    Đây là dữ liệu mô phỏng cũ, không phải khoản tiền thật. Không chuyển khoản cho đơn
                    này.
                  </p>
                  <Link to={'/my-bookings/' + booking}>Quay lại đơn</Link>
                </div>
              )
            return (
              <div className="split payment-layout">
                <section className="panel payment-main stack">
                  <BookingQRPanel key={booking} booking={booking} />
                  <Link to={'/my-bookings/' + booking}>← Quay lại chi tiết đơn</Link>
                </section>
                <aside className="panel stickyBox payment-summary">
                  <small>Mã đơn</small>
                  <h3>{b.code}</h3>
                  <small>Số tiền kiểm thử cần chuyển</small>
                  <div className="payment-amount">5.000 ₫</div>
                  <p>Chỉ chuyển một lần. Đối soát và hoàn tiền thủ công.</p>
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
function Cancel({ url, staff, real }) {
  const [preview, set] = useState(null)
  return (
    <div className="panel">
      <h3>Hủy đặt phòng</h3>
      {real && (
        <small>Hủy đơn không tự hoàn tiền. Nếu đã chuyển, Admin sẽ đối soát và hoàn thủ công.</small>
      )}
      <div className="filters">
        {(staff ? [false, true] : [false]).map((hotel) => (
          <Action
            key={String(hotel)}
            kind="light"
            go={async () => set({ ...(await call(url + '/cancel-preview', { hotel })), hotel })}
          >
            {real ? 'Hủy đơn đồ án' : hotel ? 'Khách sạn hủy' : 'Xem trước tiền hoàn'}
          </Action>
        ))}
      </div>
      {preview && (
        <>
          <p>
            {real
              ? 'Khoản chuyển thật được xử lý thủ công riêng.'
              : 'Đề nghị hoàn ' +
                preview.percent +
                '% · ' +
                money(preview.refundAmount) +
                '. Admin sẽ duyệt riêng.'}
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
export function Order() {
  const { id } = useParams(),
    { user } = useSession()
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
            staying = b.status === 'CHECKED_IN'
          return (
            <div className="split">
              <div>
                <div className="panel">
                  <span className="eyebrow">VNHOTEL · ĐÀ LẠT</span>
                  <h3>{b.qr_checkout ? 'Thông tin đơn đồ án' : 'Phiếu đặt phòng · Lịch sử mô phỏng'}</h3>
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
                    {b.qr_checkout ? 'Giá phòng tham khảo (không thu)' : 'Tổng giá mô phỏng lịch sử'}{' '}
                    <span>{money(b.total)}</span>
                  </h3>
                  {!b.qr_checkout && (
                    <>
                      <div className="line">
                        Đã thanh toán mô phỏng <b>{money(b.paid)}</b>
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
              </div>
              <aside>
                {b.qr_checkout && (
                  <div className="panel stack">
                    <h3>Thanh toán QR · 5.000 ₫</h3>
                    <p>{qrLabels[b.qr_status] || 'Chưa tạo QR'}</p>
                    <p>Khoản kiểm thử đồ án, không phải tiền phòng. Hoàn thủ công.</p>
                    {!staff && (
                      <CTA to={'/payment/result?booking=' + b.id}>Thanh toán / kiểm tra trạng thái</CTA>
                    )}
                    {user.role === 'ADMIN' && <CTA to="/experience-admin">Đối soát QR</CTA>}
                  </div>
                )}
                {!b.qr_checkout && !staff && (
                  <div className="panel">
                    <p>Đơn lịch sử, không chuyển tiền.</p>
                    <Link to="/experience">Kiểm tra lượt QR cũ nếu có</Link>
                  </div>
                )}
                {b.qr_checkout && (held || confirmed) && <Cancel url={url} staff={staff} real />}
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
