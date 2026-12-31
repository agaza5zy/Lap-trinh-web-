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
      <p>Bạn có thể yêu cầu dịch vụ qua lễ tân trong thời gian lưu trú.</p>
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
        Điều kiện hủy theo giá phòng: hoàn 100% khi hủy trước ít nhất {v.policy.full} giờ, 50% từ{' '}
        {v.policy.half} giờ đến dưới {v.policy.full} giờ. Hủy muộn hơn không hoàn.
      </p>
      <small>Điều kiện này tính theo tiền phòng, không áp dụng cho khoản kiểm thử QR.</small>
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
                <small>Sức chứa tối đa {v.capacity} khách</small>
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
                  Họ tên người lưu trú chính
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
                  <input
                    required
                    type="email"
                    name="guestEmail"
                    readOnly={web}
                    defaultValue={web ? user.email : ''}
                  />
                  <small>
                    OTP nhận phòng gửi tới email đã xác minh của tài khoản đặt phòng. Nếu đặt hộ, chủ tài
                    khoản phải đồng ý nhận phòng qua OTP.
                  </small>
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
function PolicySection({ title, children }) {
  return (
    <section className="policy-section">
      <h2>{title}</h2>
      {children}
    </section>
  )
}
export function Policy({ page }) {
  const data = useData(
    page === 'policy' ? '/availability?checkIn=' + day() + '&checkOut=' + day(1) + '&guests=1' : null,
  )
  return (
    <div className="wrap narrow section policy-page">
      <h1>
        {
          {
            terms: 'Điều khoản sử dụng',
            privacy: 'Chính sách quyền riêng tư',
            policy: 'Chính sách lưu trú',
          }[page]
        }
      </h1>
      {page === 'policy' ? (
        <>
          <p className="policy-intro">
            Thông tin về thời gian lưu trú, đặt phòng, nhận phòng và điều kiện hủy đơn tại VNHotel.
          </p>
          <PolicySection title="Đặt phòng và xác nhận">
            <ul>
              <li>
                Mỗi đơn đặt một phòng, từ 1 đến 30 đêm. Số khách không vượt quá sức chứa của hạng phòng
                đã chọn.
              </li>
              <li>
                Giá phòng và ưu đãi được tính theo ngày lưu trú, hạng phòng và tình trạng phòng tại thời
                điểm đặt.
              </li>
              <li>
                Đơn trực tuyến được giữ phòng trong 15 phút. Báo chuyển khoản đúng hạn sẽ gia hạn thời
                gian chờ đối soát lên 24 giờ. Đơn chưa được xác nhận sẽ hết hiệu lực khi quá hạn.
              </li>
              <li>Kiểm tra ngày lưu trú, thông tin liên hệ và tổng giá trước khi xác nhận đơn.</li>
            </ul>
          </PolicySection>
          <Load data={data}>
            {({ items = [] }) => {
              const v = items[0]
              if (!v?.policy)
                return (
                  <p>
                    Chưa tải được điều kiện nhận phòng và hủy phòng. Vui lòng kiểm tra ở bước đặt phòng.
                  </p>
                )
              const p = v.policy
              return (
                <>
                  <PolicySection title="Giờ nhận và trả phòng">
                    <div className="policy-times">
                      <div>
                        <CalendarDays size={20} />
                        <span>
                          Nhận phòng<strong>Từ {p.checkIn}:00</strong>
                        </span>
                      </div>
                      <div>
                        <CalendarDays size={20} />
                        <span>
                          Trả phòng<strong>Trước {p.checkOut}:00</strong>
                        </span>
                      </div>
                    </div>
                    <p>
                      Giờ địa phương Việt Nam (UTC+7). Nhận phòng sớm hoặc trả phòng muộn cần được lễ tân
                      xác nhận theo tình trạng phòng và quy định đang áp dụng.
                    </p>
                  </PolicySection>
                  <PolicySection title="Hủy phòng và hoàn tiền phòng">
                    <p>
                      Thời hạn hủy được tính lùi từ giờ nhận phòng ghi trong đơn. Mức hoàn tính trên số
                      tiền phòng đã thanh toán theo điều kiện của đơn.
                    </p>
                    <dl className="policy-rates">
                      <div>
                        <dt>Trước ít nhất {p.full} giờ</dt>
                        <dd>Hoàn 100%</dd>
                      </div>
                      <div>
                        <dt>
                          Từ {p.half} đến dưới {p.full} giờ
                        </dt>
                        <dd>Hoàn 50%</dd>
                      </div>
                      <div>
                        <dt>Dưới {p.half} giờ</dt>
                        <dd>Không hoàn</dd>
                      </div>
                      <div>
                        <dt>Không đến trước {p.noShow}:00 hôm sau</dt>
                        <dd>Không hoàn</dd>
                      </div>
                    </dl>
                    <p>
                      Trường hợp khách sạn hủy đơn, tiền phòng được hoàn đủ sau khi phê duyệt. Điều kiện
                      giá phòng này không áp dụng cho khoản chuyển thử QR.
                    </p>
                  </PolicySection>
                </>
              )
            }}
          </Load>
          <PolicySection title="Dịch vụ và lưu ý trong kỳ nghỉ">
            <ul>
              <li>
                Yêu cầu dịch vụ qua lễ tân; chi phí được ghi nhận theo bảng giá tại thời điểm sử dụng.
              </li>
              <li>Giữ gìn tài sản, tôn trọng không gian chung và các khách lưu trú khác.</li>
              <li>Kiểm tra chi tiết các khoản phát sinh trước khi hoàn tất trả phòng.</li>
            </ul>
          </PolicySection>
          <PolicySection title="Thông tin về phiên bản trải nghiệm">
            <p>
              VNHotel hiện là mô hình thực hành, chưa cung cấp lưu trú. Giá phòng là dữ liệu tham khảo.
              Khoản chuyển thử QR 5.000 ₫ là tiền thật, không phải tiền phòng; đối soát và hoàn thủ công,
              không áp dụng tỷ lệ hoàn tiền phòng nêu trên. Xem{' '}
              <Link to="/terms">điều khoản sử dụng</Link> trước khi tham gia.
            </p>
          </PolicySection>
        </>
      ) : page === 'privacy' ? (
        <>
          <p className="policy-intro">Thông tin cá nhân và dữ liệu tài khoản khi sử dụng VNHotel.</p>
          <PolicySection title="Thông tin được xử lý">
            <p>
              Hệ thống lưu thông tin tài khoản, liên hệ, phiên đăng nhập, lịch sử đơn, giao dịch và mã
              đối soát QR. Không nhập số giấy tờ tùy thân, thông tin thẻ hay dữ liệu nhạy cảm không cần
              thiết.
            </p>
          </PolicySection>
          <PolicySection title="Mục đích sử dụng">
            <p>
              Dữ liệu phục vụ xác thực tài khoản, quản lý đơn, gửi thông báo, hỗ trợ người dùng và đối
              soát giao dịch. Đăng nhập Google và email xác thực sử dụng các dịch vụ tương ứng khi được
              bật.
            </p>
          </PolicySection>
          <PolicySection title="Quản lý dữ liệu cá nhân">
            <p>
              Bạn có thể cập nhật hồ sơ và sử dụng chức năng xuất dữ liệu hoặc gửi yêu cầu quyền riêng tư
              trong trang cá nhân. Lịch sử tài chính cần được lưu để đối soát. Không chia sẻ mật khẩu, mã
              OTP hoặc thông tin đăng nhập với người khác.
            </p>
          </PolicySection>
          <PolicySection title="Phạm vi">
            <p>
              Đây là phiên bản thực hành, chưa phải chính sách vận hành của một cơ sở lưu trú thương mại.
            </p>
          </PolicySection>
        </>
      ) : (
        <>
          <p className="policy-intro">Điều kiện sử dụng hệ thống VNHotel.</p>
          <PolicySection title="Giới thiệu VNHotel">
            <p>
              VNHotel là mô hình khách sạn giả định tại Đà Lạt, chưa cung cấp dịch vụ lưu trú thực tế.
              Hình ảnh khách sạn và phòng được tạo bằng AI để minh họa thiết kế; không đại diện cho một
              cơ sở đang hoạt động.
            </p>
          </PolicySection>
          <PolicySection title="Tài khoản và thông tin đặt phòng">
            <p>
              Người tham gia phải đủ 18 tuổi. Bảo mật thông tin đăng nhập, dùng dữ liệu thử nghiệm phù
              hợp, không nhập giấy tờ thật. Kiểm tra chi tiết đơn và điều kiện hủy trước khi xác nhận.
              Không dùng hệ thống để giả mạo người khác hoặc thực hiện giao dịch trái phép.
            </p>
          </PolicySection>
          <PolicySection title="Thanh toán và đối soát">
            <p>
              Giá phòng hiển thị chỉ mang tính tham khảo. Nếu chọn tham gia chuyển thử QR, khoản 5.000 ₫
              được chuyển bằng tiền thật vào tài khoản nhận hiển thị tại bước thanh toán, không phải tiền
              phòng hoặc đặt cọc lưu trú. Chỉ chuyển đúng số tiền sau khi đọc thông tin và đồng ý; xác
              nhận và hoàn tiền được xử lý thủ công. Website không tự thu hoặc hoàn tiền qua ngân hàng.
            </p>
          </PolicySection>
          <PolicySection title="Chính sách áp dụng">
            <p>
              Điều kiện nhận phòng và hủy theo <Link to="/policy">chính sách lưu trú</Link>. Việc xác
              nhận đơn trong hệ thống không xác lập quyền lưu trú tại một khách sạn thật. Vui lòng đọc{' '}
              <Link to="/privacy">chính sách quyền riêng tư</Link> để biết cách hệ thống xử lý thông tin.
            </p>
          </PolicySection>
        </>
      )}
      <CTA to="/rooms">Tìm phòng</CTA>
    </div>
  )
}
