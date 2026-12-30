import { createRoot } from 'react-dom/client'
import { useState, useEffect, useRef, lazy, Suspense } from 'react'
import {
  BrowserRouter,
  Routes,
  Route,
  Link,
  NavLink,
  useLocation,
  useNavigate,
  Navigate,
} from 'react-router-dom'
import { QueryClientProvider } from '@tanstack/react-query'
import { Menu, X, LogOut, UserRound } from 'lucide-react'
import { useData, client, Session, call, Brand, Action, CTA } from './lib'
import { Home, Detail, Booking, Policy } from './rooms'
import { Auth, Profile } from './auth'
import { Orders, Order, Payment } from './orders'
import { Experience, ExperienceAdmin } from './experience'
import './style.css'
const Office = lazy(() => import('./office'))
function App() {
  const me = useData('/me'),
    config = useData('/config/public')
  const user = me.data?.user
  const loc = useLocation(),
    nav = useNavigate(),
    [open, set] = useState(false),
    [msg, show] = useState(null),
    timer = useRef()
  const office = user && user.role !== 'CUSTOMER'
  const officePath = office
    ? { ADMIN: '/admin', HOUSEKEEPING: '/housekeeping', RECEPTIONIST: '/staff' }[user.role]
    : null
  function toast(text, error = false) {
    show({ text, error })
    clearTimeout(timer.current)
    timer.current = setTimeout(() => show(null), 5200)
  }
  useEffect(() => {
    set(false)
    window.scrollTo(0, 0)
  }, [loc])
  const protect = (element, allow = true) =>
    me.isPending ? (
      <p>Đang tải…</p>
    ) : !user ? (
      <Navigate to="/login" state={{ next: loc.pathname + loc.search }} replace />
    ) : allow ? (
      element
    ) : (
      <Navigate to="/403" replace />
    )
  return (
    <Session.Provider value={{ user, config: config.data, toast }}>
      <header>
        <div className="wrap bar">
          <Brand />
          <nav className={open ? 'open' : ''}>
            <NavLink to="/">Trang chủ</NavLink>
            <NavLink to="/rooms">Hạng phòng</NavLink>
            <NavLink to="/policy">Chính sách</NavLink>
            {user?.role === 'ADMIN' ? (
              <NavLink to="/experience-admin">Đối soát QR</NavLink>
            ) : (
              <NavLink to="/experience">Trải nghiệm QR</NavLink>
            )}
            {office ? (
              <NavLink to={officePath}>Vận hành</NavLink>
            ) : (
              <NavLink to="/my-bookings">Đơn của tôi</NavLink>
            )}
          </nav>
          <div className="flex items-center gap-2">
            <Link className="btn small" to={user ? '/profile' : '/login'}>
              <UserRound size={17} />
              {user?.username || 'Đăng nhập'}
            </Link>
            {user && (
              <Action
                kind="icon"
                go={async () => {
                  await call('/auth/logout', {})
                  client.clear()
                  nav('/')
                }}
              >
                <LogOut aria-label="Đăng xuất" size={18} />
              </Action>
            )}
            <button className="icon menu" aria-label="Menu" onClick={() => set(!open)}>
              {open ? <X /> : <Menu />}
            </button>
          </div>
        </div>
      </header>
      {msg && (
        <div role="status" className={'toast ' + (msg.error ? 'error' : '')} onClick={() => show(null)}>
          {msg.text}
        </div>
      )}
      {(me.isError || config.isError) && (
        <div className="notice error">
          Không kết nối được API. <button onClick={() => client.invalidateQueries()}>Thử lại</button>
        </div>
      )}
      <main>
        <Suspense fallback={<p>Đang tải…</p>}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/rooms" element={<Home compact />} />
            <Route path="/rooms/:id" element={<Detail />} />
            {['login', 'register', 'verify-email', 'forgot-password', 'reset-password'].map((p) => (
              <Route key={p} path={'/' + p} element={<Auth page={p} key={p} />} />
            ))}
            <Route path="/experience" element={<Experience />} />
            <Route
              path="/experience-admin"
              element={protect(<ExperienceAdmin />, user?.role === 'ADMIN')}
            />
            <Route path="/profile" element={protect(<Profile />)} />
            <Route path="/booking" element={protect(<Booking />, user?.role !== 'HOUSEKEEPING')} />
            <Route path="/my-bookings" element={protect(<Orders />, user?.role !== 'HOUSEKEEPING')} />
            <Route path="/my-bookings/:id" element={protect(<Order />, user?.role !== 'HOUSEKEEPING')} />
            <Route
              path="/payment/result"
              element={protect(<Payment />, user?.role !== 'HOUSEKEEPING')}
            />
            {['admin', 'housekeeping', 'staff'].map((p) => (
              <Route
                key={p}
                path={'/' + p + '/*'}
                element={protect(
                  <Office />,
                  office && (user?.role === 'ADMIN' || officePath === '/' + p),
                )}
              />
            ))}
            {['privacy', 'terms', 'policy'].map((p) => (
              <Route key={p} path={'/' + p} element={<Policy page={p} />} />
            ))}
            <Route
              path="*"
              element={
                <div className="wrap section">
                  <h1>
                    {loc.pathname === '/403' ? 'Bạn không có quyền truy cập' : 'Không tìm thấy trang'}
                  </h1>
                  <CTA to="/">Về trang chủ</CTA>
                </div>
              }
            />
          </Routes>
        </Suspense>
      </main>
      <footer>
        <div className="wrap flex flex-wrap items-center gap-6">
          <Brand />
          <span>Đà Lạt · Việt Nam</span>
          <Link to="/terms">Điều khoản</Link>
          <Link to="/privacy">Quyền riêng tư</Link>
          <span>Website đồ án · Không cung cấp lưu trú · Chuyển khoản trải nghiệm riêng, tự nguyện</span>
        </div>
      </footer>
    </Session.Provider>
  )
}
createRoot(document.getElementById('root')).render(
  <BrowserRouter>
    <QueryClientProvider client={client}>
      <App />
    </QueryClientProvider>
  </BrowserRouter>,
)
