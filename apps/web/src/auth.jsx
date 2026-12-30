import { useState, useEffect } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import {
  call,
  client,
  labels,
  useSession,
  SmartForm,
  Action,
  day,
  vn,
  downloadFile,
  useData,
  time,
} from './lib'
const pages = {
  login: ['Đăng nhập', 'username', 'password'],
  register: [
    'Đăng ký',
    'username',
    'fullName',
    'email',
    'phone',
    'birthDate',
    'password',
    'confirmPassword',
  ],
  'verify-email': ['Xác minh email', 'email', 'otp'],
  'forgot-password': ['Quên mật khẩu', 'identifier'],
  'reset-password': ['Đặt lại mật khẩu', 'identifier', 'otp', 'newPassword', 'confirmPassword'],
}
const fields = { username: 'text', fullName: 'text', phone: 'tel', birthDate: 'date' }
export function Auth({ page }) {
  const [mfa, challenge] = useState(false)
  const [title, ...keys] = pages[page],
    nav = useNavigate(),
    loc = useLocation(),
    { config, toast, user } = useSession()
  const {
    register,
    handleSubmit,
    watch,
    formState: { isSubmitting },
  } = useForm({
    defaultValues: { email: loc.state?.email || user?.email, identifier: loc.state?.identifier },
  })
  const [err, fail] = useState(
    loc.search.includes('error=conflict')
      ? 'Email đã được sử dụng. Đăng nhập bằng tài khoản VNHotel.'
      : loc.search.includes('error=')
        ? 'Không thể đăng nhập Google.'
        : '',
  )
  const [seconds, set] = useState(loc.state?.sent ? 60 : 0)
  useEffect(() => {
    if (seconds) {
      const t = setTimeout(() => set(seconds - 1), 1000)
      return () => clearTimeout(t)
    }
  }, [seconds])
  const signup = page === 'register',
    login = page === 'login',
    reset = page === 'reset-password',
    verify = page === 'verify-email'
  const disabled = !login && config?.emailRegistrationAvailable === false
  const send = async (d) => {
    try {
      fail('')
      if (login) {
        const { user: u, mfaRequired } = await call('/auth/login', {
          username: d.username,
          password: d.password,
          otp: d.otp,
        })
        if (mfaRequired) {
          challenge(true)
          return
        }
        client.clear()
        const next = loc.state?.next
        nav(
          next?.startsWith('/') && !next.startsWith('//')
            ? next
            : { ADMIN: '/admin', RECEPTIONIST: '/staff', HOUSEKEEPING: '/housekeeping' }[u.role] || '/',
          { replace: true },
        )
        return
      }
      if (signup || reset) {
        if ((d.password || d.newPassword) !== d.confirmPassword)
          throw Error('Mật khẩu xác nhận không khớp')
        if (signup && (!z.email().safeParse(d.email).success || !/^(0|\+84)[35789]\d{8}$/.test(d.phone)))
          throw Error('Email hoặc điện thoại không hợp lệ')
      }
      if (reset) {
        const { resetToken } = await call('/auth/verify-otp', { identifier: d.identifier, otp: d.otp })
        await call('/auth/reset', { resetToken, newPassword: d.newPassword })
        client.clear()
        toast('Đã đổi mật khẩu. Hãy đăng nhập lại.')
        nav('/login')
        return
      }
      const body = Object.fromEntries(keys.map((k) => [k, d[k]]))
      if (signup) body.acceptPolicy = d.acceptPolicy
      await call('/auth/' + (page === 'forgot-password' ? 'forgot' : page), body)
      if (verify) {
        await client.invalidateQueries()
        toast('Đã xác minh email')
        nav(user ? '/profile' : '/login')
      } else
        nav(signup ? '/verify-email' : '/reset-password', {
          state: { ...Object.fromEntries(['email', 'identifier'].map((k) => [k, d[k]])), sent: true },
        })
    } catch (e) {
      fail(e.message)
    }
  }
  return (
    <div className="auth">
      <div className="panel">
        <span className="eyebrow">VNHOTEL · ĐÀ LẠT</span>
        <h2>{title}</h2>
        {disabled ? (
          <p>Chưa cấu hình gửi email. Vui lòng dùng tài khoản đã xác minh.</p>
        ) : (
          <form className="stack" onSubmit={handleSubmit(send)}>
            {(verify || reset) && (
              <small>
                Mã có hiệu lực 5 phút.{' '}
                {config?.emailDelivery === 'console'
                  ? 'Xem mã tại terminal API trên máy cá nhân.'
                  : 'Kiểm tra email nếu tài khoản hợp lệ.'}
              </small>
            )}
            {keys.map((k) => (
              <label key={k}>
                {labels[k]}
                <input
                  {...register(k)}
                  type={
                    fields[k] || (/password/i.test(k) ? 'password' : k === 'email' ? 'email' : 'text')
                  }
                  autoComplete={
                    k === 'password' && login
                      ? 'current-password'
                      : /password/i.test(k)
                        ? 'new-password'
                        : k === 'otp'
                          ? 'one-time-code'
                          : 'off'
                  }
                  placeholder={!login && /password/i.test(k) ? 'Ít nhất 12 ký tự' : ''}
                  required
                  pattern={
                    k === 'username' ? '[a-zA-Z0-9_]{4,30}' : k === 'otp' ? '[0-9]{6}' : undefined
                  }
                  max={k === 'birthDate' ? String(+day().slice(0, 4) - 18) + day().slice(4) : undefined}
                  minLength={!login && /password/i.test(k) ? 12 : undefined}
                />
              </label>
            ))}
            {mfa && (
              <label>
                Mã OTP quản trị
                <input required pattern="[0-9]{6}" {...register('otp')} />
              </label>
            )}
            {signup && (
              <label className="row">
                <input required type="checkbox" {...register('acceptPolicy')} />
                Tôi đồng ý{' '}
                <Link to="/terms" target="_blank">
                  điều khoản
                </Link>
              </label>
            )}
            {err && (
              <div className="error" role="alert">
                {err}
              </div>
            )}
            <button disabled={isSubmitting}>{isSubmitting ? 'Đang xử lý…' : title}</button>
            {(reset || verify) && (
              <Action
                kind="light"
                disabled={seconds > 0}
                go={async () => {
                  await call(
                    verify ? '/auth/resend' : '/auth/forgot',
                    verify ? { email: watch('email') } : { identifier: watch('identifier') },
                  )
                  set(60)
                  return 'Hãy kiểm tra mã mới nếu tài khoản hợp lệ'
                }}
              >
                Gửi lại mã {seconds ? '(' + seconds + 's)' : ''}
              </Action>
            )}
          </form>
        )}
        {(login || signup) && config?.authProviders.google && (
          <a className="btn light" href="/api/v1/auth/google/start">
            Tiếp tục với Google
          </a>
        )}
        <div className="filters">
          {login ? (
            <>
              <Link to="/register">Tạo tài khoản</Link>
              <Link to="/forgot-password">Quên mật khẩu?</Link>
              <Link to="/verify-email">Xác minh email</Link>
            </>
          ) : (
            <Link to="/login">Về đăng nhập</Link>
          )}
        </div>
      </div>
    </div>
  )
}
export function Profile() {
  const requests = useData('/me/privacy-requests')
  const { user: u, config } = useSession(),
    nav = useNavigate()
  const logout = () => {
    client.clear()
    nav('/login')
    return 'Vui lòng đăng nhập lại'
  }
  return (
    <div className="wrap section narrow">
      <h1>Hồ sơ cá nhân</h1>
      <p>
        {vn(u.role)} · {u.email} ·{' '}
        {u.verified ? 'Đã xác minh' : <Link to="/verify-email">Xác minh ngay</Link>}
      </p>
      <div className="panel">
        <SmartForm
          fields={fields}
          initial={u}
          onSave={async (d) => {
            await call('/me', { ...d, acceptPolicy: true }, 'PATCH')
            return 'Đã lưu hồ sơ'
          }}
        >
          <label className="row">
            <input type="checkbox" required />
            Đồng ý điều khoản 3.1
          </label>
        </SmartForm>
      </div>
      {config?.authProviders.google && u.role === 'CUSTOMER' && (
        <div className="panel">
          <h3>Liên kết Google cùng email</h3>
          <SmartForm
            fields={{ password: 'password' }}
            submit="Xác thực và liên kết"
            onSave={async (d) => {
              location.assign((await call('/me/link-google', d)).url)
            }}
          />
        </div>
      )}
      <div className="panel">
        <h3>Đổi mật khẩu</h3>
        <SmartForm
          fields={{ password: 'password', newPassword: 'password' }}
          onSave={async (d) => {
            await call('/me/change-password', d)
            return logout()
          }}
        />
      </div>
      {config?.emailRegistrationAvailable && (
        <div className="panel">
          <h3>Thay đổi email</h3>
          <SmartForm
            fields={{ email: 'email', password: 'password' }}
            submit="Gửi mã"
            onSave={async (d) => {
              await call('/me/email', d)
              return 'Kiểm tra mã tại email mới'
            }}
          />
          <hr />
          <SmartForm
            fields={{ otp: 'text' }}
            submit="Xác minh"
            onSave={async (d) => {
              await call('/me/verify-email', d)
              return logout()
            }}
          />
        </div>
      )}
      <div className="panel">
        <h3>Quyền riêng tư</h3>
        <p>
          Bạn có thể tải bản sao hồ sơ, đơn và giao dịch của mình. Để chỉnh sửa thông tin, hãy lưu hồ sơ
          ở trên.
        </p>
        <Action
          kind="light"
          go={async () => {
            await downloadFile('/me/export', 'VNHotel-du-lieu.json')
            return 'Đã xuất dữ liệu cá nhân'
          }}
        >
          Tải dữ liệu của tôi
        </Action>
        {requests.data?.items.map((x) => (
          <p key={x.id}>
            {vn(x.kind)} · {time(x.created_at)} · {x.processed_at ? 'Đã xử lý' : 'Chờ xử lý'}
          </p>
        ))}
        <SmartForm
          fields={{
            kind: u.role === 'CUSTOMER' ? ['EXPORT', 'CORRECT', 'DELETE'] : ['EXPORT', 'CORRECT'],
          }}
          submit="Gửi yêu cầu"
          confirm="Gửi yêu cầu xử lý dữ liệu cá nhân?"
          onSave={async (d) => {
            await call('/me/privacy-requests', d)
            return 'Đã gửi yêu cầu'
          }}
        />
      </div>
    </div>
  )
}
