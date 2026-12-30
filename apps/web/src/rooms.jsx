import { Link, useNavigate, useSearchParams, useParams } from 'react-router-dom'
import { useState, useRef, lazy, Suspense } from 'react'
import {
  CalendarDays,
  UsersRound,
  Search,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Check,
  MapPin,
} from 'lucide-react'
import { useData, Load, money, date, day, call, form, Empty, CTA, useSession } from './lib'
function roomPhoto(image) {
  const sample = /^\/rooms\/(SGL_STD|SGL_DLX|DBL_STD|DBL_DLX)\.svg$/.exec(image || '/rooms/SGL_STD.svg')
  return sample ? '/photos/' + sample[1] + '.webp' : image || '/photos/SGL_STD.webp'
}
function useStay() {
  const [params] = useSearchParams()
  const checkIn = params.get('checkIn') || day(1),
    checkOut = params.get('checkOut') || day(2),
    guests = Number(params.get('guests') || 1)
  const stay = { checkIn, checkOut, guests }
  return { stay, qs: new URLSearchParams(stay).toString(), roomTypeId: Number(params.get('roomTypeId')) }
}
const DatePicker = lazy(() => import('./DatePicker'))
function SearchBar({ to = '/rooms' }) {
  const { stay } = useStay(),
    nav = useNavigate()
  const [a, setA] = useState(stay.checkIn),
    [b, setB] = useState(stay.checkOut)
  const [picker, show] = useState(null)
  const next = (d, n = 1) => new Date(Date.parse(d) + n * 86400000).toISOString().slice(0, 10)
  const selectDate = (d) => {
    if (picker === 'Nhận phòng') {
      setA(d)
      if (d >= b || b > next(d, 30)) setB(next(d))
    } else setB(d)
  }
  return (
    <form
      className="search"
      onSubmit={(e) => {
        e.preventDefault()
        nav(to + '?' + new URLSearchParams(form(e)))
      }}
    >
      <label>
        <CalendarDays />
        Nhận phòng
        <input type="hidden" name="checkIn" value={a} />
        <button
          type="button"
          className="stayDate"
          aria-label={'Nhận phòng ' + date(a)}
          aria-haspopup="dialog"
          onClick={() => show('Nhận phòng')}
        >
          {date(a)}
        </button>
      </label>
      <label>
        <CalendarDays />
        Trả phòng
        <input type="hidden" name="checkOut" value={b} />
        <button
          type="button"
          className="stayDate"
          aria-label={'Trả phòng ' + date(b)}
          aria-haspopup="dialog"
          onClick={() => show('Trả phòng')}
        >
          {date(b)}
        </button>
      </label>
      <label>
        <UsersRound />
        Khách
        <select name="guests" defaultValue={stay.guests}>
          {Array.from({ length: 5 }, (_, i) => (
            <option key={i} value={i + 1}>
              {i + 1} khách
            </option>
          ))}
        </select>
      </label>
      <button>
        <Search size={19} />
        Tìm phòng
      </button>
      {picker && (
        <Suspense fallback={null}>
          <DatePicker
            title={picker}
            value={picker === 'Nhận phòng' ? a : b}
            min={picker === 'Nhận phòng' ? day() : next(a)}
            max={picker === 'Nhận phòng' ? day(365) : next(a, 30)}
            choose={selectDate}
            close={() => show(null)}
          />
        </Suspense>
      )}
    </form>
  )
}
function ServicesShowcase() {
  const data = useData('/services')
  return (
    <section className="section hospitality-services">
      <span className="eyebrow">TRẢI NGHIỆM LƯU TRÚ</span>
      <h2>Dịch vụ tại VNHotel</h2>
      <p>Dịch vụ mô phỏng được lễ tân ghi nhận trong thời gian lưu trú.</p>
      <Load data={data}>
        {({ items }) =>
          items.length ? (
            <div className="service-grid">
              {items.map((s) => (
                <article className="panel service-card" key={s.id}>
                  <h3>{s.name}</h3>
                  <strong>{money(s.price)}</strong>
                  <small> / lượt</small>
                </article>
              ))}
            </div>
          ) : (
            <Empty>Chưa có dịch vụ.</Empty>
          )
        }
      </Load>
    </section>
  )
}
export function Home({ compact }) {
  const { qs, stay } = useStay(),
    [limit, set] = useState(0),
    [amenity, choose] = useState(''),
    [filter, select] = useState('')
  const data = useData(
    '/availability?' + qs + '&maxPrice=' + limit + '&amenity=' + encodeURIComponent(amenity),
  )
  return (
    <>
      {!compact && (
        <section className="hero">
          <div className="wrap">
            <div className="eyebrow">
              <MapPin size={16} /> ĐÀ LẠT · VIỆT NAM
            </div>
            <h1>
              Thức giấc giữa
              <br />
              <em>đồi thông.</em>
            </h1>
            <p>Chọn một căn phòng ấm, đón một sớm mai thật chậm.</p>
          </div>
        </section>
      )}
      <div className={'wrap ' + (compact ? 'section' : 'overlap')}>
        {compact && <h1>Tìm phòng</h1>}
        <SearchBar key={qs} />
        <p className="experience-note">
          Website đồ án, không nhận đặt phòng thật. Khoản kiểm thử 5.000 ₫ cho mỗi đơn mới, hoàn thủ
          công.
        </p>
        <section className="section">
          <div className="heading">
            <div>
              <span className="eyebrow">LƯU TRÚ TẠI VNHOTEL</span>
              <h2>{compact ? 'Kết quả tìm kiếm' : 'Chọn hạng phòng'}</h2>
            </div>
            <div className="filters">
              <select aria-label="Loại phòng" value={filter} onChange={(e) => select(e.target.value)}>
                <option value="">Tất cả hạng phòng</option>
                <option>Đơn</option>
                <option>Đôi</option>
                <option>cao cấp</option>
                <option>thường</option>
              </select>
              <select aria-label="Tiện nghi" value={amenity} onChange={(e) => choose(e.target.value)}>
                <option value="">Tiện nghi</option>
                {['Bồn tắm', 'Ban công', 'Tủ lạnh', 'Wi-Fi'].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
              <select aria-label="Mức giá" value={limit} onChange={(e) => set(e.target.value)}>
                <option value="0">Mọi mức giá</option>
                {[600000, 1000000, 2000000, 5000000].map((x) => (
                  <option key={x} value={x}>
                    Đến {money(x)}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <Load data={data}>
            {({ items }) => {
              const choices = items.filter((t) => t.name.includes(filter))
              return choices.length ? (
                <div className="cards">
                  {choices.map((t) => (
                    <Link key={t.id} to={'/rooms/' + t.id + '?' + qs} className="room">
                      <div className="picture">
                        <img alt={t.name} src={roomPhoto(t.image)} />
                        <span>
                          {t.availableCount ? 'Còn ' + t.availableCount + ' phòng' : 'Hết phòng'}
                        </span>
                      </div>
                      <div className="pad">
                        <div className="flex justify-between items-center">
                          <h3>{t.name}</h3>
                          <ArrowUpRight size={21} />
                        </div>
                        <small>
                          {t.capacity} khách · {t.amenities.slice(-3).join(' · ')}
                        </small>
                        <hr />
                        <small>Tổng kỳ nghỉ · {t.nightly.length} đêm</small>
                        <br />
                        <strong>{money(t.total)}</strong>
                        <small> · Đã gồm thuế và phí</small>
                      </div>
                    </Link>
                  ))}
                </div>
              ) : (
                <Empty>Không có phòng phù hợp cho {stay.guests} khách. Hãy đổi ngày hoặc bộ lọc.</Empty>
              )
            }}
          </Load>
        </section>
        {!compact && <ServicesShowcase />}
        {!compact && (
          <p className="photo-note">
            Ảnh minh họa bằng AI, không phải hình ảnh khách sạn đang hoạt động.
          </p>
        )}
      </div>
    </>
  )
}
function Calendar({ id, start }) {
  const [month, setMonth] = useState(start.slice(0, 7))
  const data = useData('/rooms/' + id + '/calendar?month=' + month)
  const shift = (n) => {
    const d = new Date(month + '-01')
    d.setUTCMonth(d.getUTCMonth() + n)
    setMonth(d.toISOString().slice(0, 7))
  }
  return (
    <div className="panel">
      <div className="heading">
        <h3>Lịch phòng · {month.split('-').reverse().join('/')}</h3>
        <div className="flex">
          <button className="icon" aria-label="Tháng trước" onClick={() => shift(-1)}>
            <ChevronLeft />
          </button>
          <button className="icon" aria-label="Tháng sau" onClick={() => shift(1)}>
            <ChevronRight />
          </button>
        </div>
      </div>
      <Load data={data}>
        {({ days }) => (
          <div className="calendar">
            {['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].map((x) => (
              <b key={x}>{x}</b>
            ))}
            {days.map(({ date: dt, availableCount: n, price }, i) => (
              <div
                className={dt < day() ? 'past' : ''}
                key={dt}
                style={!i ? { gridColumnStart: ((new Date(dt).getUTCDay() + 6) % 7) + 1 } : {}}
                title={money(price)}
              >
                {i + 1}
                <small>{dt < day() ? 'Qua' : n ? n + ' P' : 'Hết'}</small>
                {dt >= day() && <small>{price / 1000}k</small>}
              </div>
            ))}
          </div>
        )}
      </Load>
      <small>P là số phòng còn trống · k là nghìn đồng mỗi đêm</small>
    </div>
  )
}
function Bill({ v }) {
  return (
    <>
      <h3>{v.name}</h3>
      <p className="line">
        Số đêm <b>{v.nightly.length}</b>
      </p>
      {v.nightly.map((n) => (
        <p className="line" key={n.date}>
          {date(n.date)} <span>{money(n.price)}</span>
        </p>
      ))}
      <p className="line">
        Tiền phòng trước ưu đãi{' '}
        <b>{money(v.nightly.reduce((total, n) => total + Number(n.price), 0))}</b>
      </p>
      {v.discount > 0 && (
        <p className="line">
          Ưu đãi <span>−{money(v.discount)}</span>
        </p>
      )}
      <hr />
      <h3 className="line">
        Tổng giá phòng tham khảo <span>{money(v.total)}</span>
      </h3>
      <small>
        Đã gồm thuế và phí · Nhận {v.policy.checkIn}h, trả {v.policy.checkOut}h
      </small>
      <p>
        Chính sách giá phòng minh họa, không áp dụng khoản QR 5.000 ₫: hoàn 100% khi hủy trước ít nhất{' '}
        {v.policy.full} giờ, 50% từ {v.policy.half} giờ đến dưới {v.policy.full} giờ. Hủy muộn hơn không
        hoàn.
      </p>
    </>
  )
}
export function Detail() {
  const { id } = useParams(),
    { stay, qs } = useStay(),
    data = useData('/availability?roomTypeId=' + id + '&' + qs),
    reviews = useData('/rooms/' + id + '/reviews')
  return (
    <div className="wrap section">
      <Link to={'/rooms?' + qs}>← Các hạng phòng</Link>
      <div className="spacer" />
      <SearchBar to={'/rooms/' + id} />
      <Load data={data}>
        {({ items: [v] }) =>
          v ? (
            <div className="split section">
              <div>
                <img className="cover" src={roomPhoto(v.image)} alt={v.name} />
                <h2>{v.name}</h2>
                <small>Ảnh phòng minh họa · {v.capacity} khách</small>
                <p>{v.description}</p>
                <div className="filters">
                  {v.amenities.map((x) => (
                    <span className="pill" key={x}>
                      <Check size={14} />
                      {x}
                    </span>
                  ))}
                </div>
                <Calendar id={id} start={stay.checkIn} />
                <h3>Đánh giá sau lưu trú</h3>
                <Load data={reviews}>
                  {({ items }) =>
                    items.length ? (
                      <>
                        <div className="review-overview panel">
                          <strong>
                            {(
                              items.reduce((sum, x) => sum + Number(x.rating), 0) / items.length
                            ).toFixed(1)}{' '}
                            / 5
                          </strong>
                          <span>{items.length} đánh giá hiển thị</span>
                        </div>
                        {items.map((x, i) => (
                          <div key={i} className="panel">
                            <div className="review-stars" aria-label={x.rating + ' trên 5 sao'}>
                              {'★'.repeat(x.rating)}
                              {'☆'.repeat(5 - x.rating)}
                            </div>
                            <p>{x.comment}</p>
                            <small>{date(x.created_at)}</small>
                            {x.reply && <p>VNHotel · {x.reply}</p>}
                          </div>
                        ))}
                      </>
                    ) : (
                      <Empty>Chưa có đánh giá.</Empty>
                    )
                  }
                </Load>
              </div>
              <aside className="panel stickyBox">
                <Bill v={v} />
                {v.availableCount ? (
                  <CTA to={'/booking?roomTypeId=' + id + '&' + qs}>Đặt phòng</CTA>
                ) : (
                  <Empty>Hết phòng</Empty>
                )}
              </aside>
            </div>
          ) : (
            <Empty>Hạng phòng này không phù hợp số khách.</Empty>
          )
        }
      </Load>
    </div>
  )
}
export function Booking() {
  const { roomTypeId, stay, qs } = useStay(),
    { user } = useSession(),
    nav = useNavigate(),
    [voucher, set] = useState(''),
    [price, update] = useState(null),
    [error, fail] = useState(''),
    [busy, wait] = useState(false)
  const data = useData('/availability?roomTypeId=' + roomTypeId + '&' + qs)
  const token = useRef(crypto.randomUUID())
  const web = user.role === 'CUSTOMER'
  if (!user.verified || !user.username)
    return (
      <div className="wrap section">
        <CTA to={user.username ? '/verify-email' : '/profile'}>Hoàn thiện hồ sơ và xác minh email</CTA>
      </div>
    )
  return (
    <div className="wrap section">
      {web && (
        <ol className="checkout-steps">
          <li aria-current="step">1. Thông tin khách</li>
          <li>2. Chọn thanh toán</li>
          <li>3. Xác nhận giao dịch</li>
        </ol>
      )}
      <h1>{web ? 'Xác nhận đặt phòng' : 'Tạo đơn tại quầy'}</h1>
      <p>
        {date(stay.checkIn)} – {date(stay.checkOut)} · {stay.guests} khách · 1 phòng
      </p>
      <Load data={data}>
        {({ items: [base] }) => {
          const v = price || base
          if (!v) return <Empty>Vui lòng chọn lại phòng.</Empty>
          const payload = { ...stay, roomTypeId, voucherCode: voucher }
          return (
            <div className="split">
              <form
                className="panel stack"
                onSubmit={async (e) => {
                  e.preventDefault()
                  wait(true)
                  fail('')
                  try {
                    const b = await call(
                      '/bookings',
                      { ...payload, ...form(e), expectedTotal: v.total, policyVersion: v.policyVersion },
                      'POST',
                      token.current,
                    )
                    nav(web ? '/payment/result?booking=' + b.id : '/my-bookings/' + b.id)
                  } catch (error) {
                    fail(error.message)
                  } finally {
                    wait(false)
                  }
                }}
              >
                <h3>Thông tin khách lưu trú</h3>
                <small>
                  Chỉ nhập dữ liệu thử nghiệm. Sau bước này bạn sẽ chọn phương thức thanh toán.
                </small>
                <label>
                  Họ tên khách
                  <input
                    required
                    minLength={2}
                    name="guestName"
                    defaultValue={web ? user.fullName : ''}
                  />
                </label>
                <label>
                  Điện thoại
                  <input required type="tel" name="guestPhone" defaultValue={web ? user.phone : ''} />
                </label>
                <label>
                  Email liên hệ
                  <input required type="email" name="guestEmail" defaultValue={web ? user.email : ''} />
                </label>
                <label>
                  Ghi chú
                  <textarea maxLength={500} name="note" />
                </label>
                <div className="flex items-end gap-2">
                  <label className="grow">
                    Mã ưu đãi
                    <input
                      value={voucher}
                      onChange={(e) => {
                        set(e.target.value)
                        update(null)
                      }}
                      placeholder="WELCOME10"
                    />
                  </label>
                  <button
                    type="button"
                    className="light"
                    onClick={async () => {
                      try {
                        update(await call('/quotes', payload))
                        fail('')
                      } catch (err) {
                        fail(err.message)
                      }
                    }}
                  >
                    Áp dụng
                  </button>
                </div>
                <label className="row">
                  <input type="checkbox" required />
                  Tôi đồng ý chính sách hủy và chỉ dùng dữ liệu thử.
                </label>
                {error && (
                  <p role="alert" className="error">
                    {error}
                  </p>
                )}
                <button disabled={busy || (!!voucher && !price)}>
                  {web ? 'Tiếp tục thanh toán 5.000 ₫' : 'Xác nhận đơn tại quầy'}
                </button>
              </form>
              <div className="panel">
                <img className="cover short" src={roomPhoto(v.image)} alt={v.name} />
                <Bill v={v} />
                <strong>
                  {web
                    ? 'Chỉ chuyển 5.000 ₫ cho đơn kiểm thử; giá phòng chỉ để tham khảo'
                    : 'Thu đủ tại quầy trước khi trả phòng'}
                </strong>
              </div>
            </div>
          )
        }}
      </Load>
    </div>
  )
}
export function Policy({ page }) {
  const data = useData('/availability?checkIn=' + day() + '&checkOut=' + day(1) + '&guests=1')
  return (
    <div className="wrap narrow section">
      <h1>{{ terms: 'Điều khoản', privacy: 'Quyền riêng tư', policy: 'Chính sách lưu trú' }[page]}</h1>
      <p>
        VNHotel là đồ án học tập tại Đà Lạt, không cung cấp lưu trú thật. Chỉ dùng dữ liệu thử nghiệm,
        không nhập giấy tờ thật. Khoản kiểm thử QR 5.000 ₫ cho mỗi đơn mới được đối soát và hoàn thủ
        công, không phải tiền phòng. Người tham gia phải đủ 18 tuổi.
      </p>
      {page === 'privacy' ? (
        <p>
          Hệ thống lưu thông tin liên hệ, phiên, lịch sử đơn, giao dịch minh họa và mã/trạng thái chuyển
          khoản QR theo từng đơn để đối soát. Bạn có thể sửa hồ sơ hoặc yêu cầu xuất, ẩn danh qua trang
          cá nhân. Lịch sử tài chính được giữ để đối soát.
        </p>
      ) : (
        <Load data={data}>
          {({ items: [v] }) =>
            v && (
              <>
                <p>
                  Mỗi đơn một phòng từ 1 đến 30 đêm. Nhận từ {v.policy.checkIn}h, trả trước{' '}
                  {v.policy.checkOut}h, theo giờ Việt Nam. Đơn trực tuyến giữ phòng tạm thời trong 15
                  phút; báo đã chuyển đúng hạn gia hạn chờ đối soát 24 giờ. Xác nhận đơn đồ án không xác
                  nhận lưu trú.
                </p>
                <p>
                  Chính sách minh họa giá phòng (không áp dụng cho khoản QR 5.000 ₫): hủy trước giờ nhận
                  ít nhất {v.policy.full} giờ được hoàn 100%, từ {v.policy.half} đến dưới {v.policy.full}{' '}
                  giờ hoàn 50%. Hủy sau mốc này hoặc không đến trước {v.policy.noShow}h hôm sau sẽ không
                  được hoàn. Khách sạn hủy sẽ hoàn đủ sau phê duyệt.
                </p>
              </>
            )
          }
        </Load>
      )}
      <CTA to="/rooms">Tìm phòng</CTA>
    </div>
  )
}
