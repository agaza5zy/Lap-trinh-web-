import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import SocialLoginButtons from '../components/SocialLoginButtons';

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState('username');
  const [form, setForm] = useState({ fullName: '', username: '', email: '', password: '', confirmPassword: '' });
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  function change(event) { setForm((old) => ({ ...old, [event.target.name]: event.target.value })); }
  async function submit(event) {
    event.preventDefault(); setError(''); setMessage('');
    if (mode === 'username' && !/^[a-z][a-z0-9_]{2,39}$/.test(form.username.trim().toLowerCase())) return setError('Tên đăng nhập gồm 3–40 ký tự: chữ thường, số, _; phải bắt đầu bằng chữ.');
    if (mode === 'gmail' && !/^[^\s@]+@gmail\.com$/i.test(form.email.trim())) return setError('Vui lòng nhập Gmail hợp lệ.');
    if (form.password.length < 8 || !/[A-Za-z]/.test(form.password) || !/\d/.test(form.password)) return setError('Mật khẩu cần ít nhất 8 ký tự, có chữ và số.');
    if (form.password !== form.confirmPassword) return setError('Mật khẩu xác nhận không khớp.');
    try {
      setLoading(true);
      const result = await register({ mode, fullName: form.fullName, username: form.username, email: form.email, password: form.password });
      if (result.token) { navigate('/account'); return; }
      setMessage(result.message || 'Kiểm tra Gmail để xác minh tài khoản.');
    } catch (err) { setError(err.response?.data?.message || 'Không thể tạo tài khoản.'); }
    finally { setLoading(false); }
  }
  return <main className="auth-layout">
    <div className="auth-visual register-visual"><div className="auth-visual-copy"><span className="eyebrow">YOUR NEXT CHAPTER</span><h2>Đi đâu cũng được. Miễn là có một nơi để trở về.</h2><p>VNHotel Đà Lạt — tìm phòng, đặt phòng và thanh toán thuận tiện.</p></div></div>
    <div className="auth-panel"><div className="auth-card"><Link to="/" className="auth-brand">✦ VNHotel</Link><span className="eyebrow dark">BẮT ĐẦU HÀNH TRÌNH</span><h1>Tạo tài khoản mới</h1>
      <div className="auth-mode-tabs" role="group" aria-label="Cách đăng ký">
        <button type="button" className={mode === 'username' ? 'active' : ''} onClick={() => { setMode('username'); setError(''); }}>Tên đăng nhập</button>
        <button type="button" className={mode === 'gmail' ? 'active' : ''} onClick={() => { setMode('gmail'); setError(''); }}>Gmail</button>
      </div>
      {error && <div className="alert alert-error">{error}</div>}{message && <div className="alert alert-success">{message}</div>}
      <form className="stack-form" onSubmit={submit}>
        <label>Họ và tên<input name="fullName" required maxLength={100} value={form.fullName} onChange={change} placeholder="Nguyễn Văn An" /></label>
        {mode === 'username' ? <label>Tên đăng nhập<input name="username" autoComplete="username" required maxLength={40} value={form.username} onChange={change} placeholder="nguyenvanan" /><small>Không cần email khi tạo tài khoản. Bạn sẽ nhập email liên hệ khi đặt phòng.</small></label> : <label>Gmail<input name="email" type="email" required autoComplete="email" value={form.email} onChange={change} placeholder="ban@gmail.com" /><small>Bắt buộc xác minh qua email trước khi đăng nhập.</small></label>}
        <label>Mật khẩu<input name="password" type="password" required autoComplete="new-password" value={form.password} onChange={change} placeholder="Ít nhất 8 ký tự, có chữ và số" /></label>
        <label>Nhập lại mật khẩu<input name="confirmPassword" type="password" required autoComplete="new-password" value={form.confirmPassword} onChange={change} placeholder="Nhập lại mật khẩu" /></label>
        <button className="btn btn-wide" type="submit" disabled={loading}>{loading ? 'Đang tạo tài khoản…' : mode === 'gmail' ? 'Đăng ký & xác minh Gmail ↗' : 'Tạo tài khoản ↗'}</button>
      </form>
      <div className="auth-divider"><span>hoặc đăng ký với</span></div><SocialLoginButtons onError={setError} /><p className="auth-switch">Đã có tài khoản? <Link to="/login">Đăng nhập</Link></p>
    </div></div></main>;
}
