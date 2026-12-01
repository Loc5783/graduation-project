import '../styles/securityForms.css';
import { useState } from 'react';
import { useLanguage } from '../context/LanguageContext.jsx';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { apiRequest } from '../services/authService.js';
import { useAuthContext } from '../context/AuthContext.jsx';
import { AuthBrandHeader } from '../shared/components/AuthIcons.jsx';

export default function SecurityCode() {
  const { lang } = useLanguage();
  const text = (vi, en) => lang === 'en' ? en : vi;
  const location = useLocation();
  const navigate = useNavigate();
  const { checkSession } = useAuthContext();
  const recovery = location.pathname === '/forgot-password';
  const [challengeId, setChallengeId] = useState(location.state?.challengeId || '');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    try {
      const endpoint = recovery ? (challengeId ? 'reset-password' : 'forgot-password') : 'verify-login';
      const result = await apiRequest(`/api/auth/${endpoint}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, challengeId, code, newPassword: password }) });
      if (!result.success) { setNotice(result.message); return; }
      if (recovery && !challengeId) { setChallengeId(result.data.challengeId); setNotice(result.message); return; }
      if (recovery) { navigate('/login', { replace: true, state: { notice: result.message } }); return; }
      const user = await checkSession();
      if (user) navigate('/overview', { replace: true });
      else setNotice('Không thể kiểm tra phiên. Vui lòng đăng nhập lại.');
    } catch { setNotice(text('Không thể kết nối. Vui lòng thử lại.', 'Connection failed. Please try again.')); } finally { setBusy(false); }
  }
  return <div className="au-page-wrapper"><div className="au-card au-card-login security-code-card">
    <AuthBrandHeader />
    <h1 className="au-title">{recovery ? text('Khôi phục mật khẩu', 'Recover password') : text('Xác thực hai bước', 'Two-step verification')}</h1>
    <p>{text('Mã email có hiệu lực 10 phút và tối đa 5 lần thử.', 'Email codes expire in 10 minutes and allow up to five attempts.')}</p>
    {notice && <p role="status">{notice}</p>}
    {!recovery && !challengeId ? <p>{text('Vui lòng đăng nhập trước để nhận mã.', 'Sign in first to receive a code.')}</p> : <form onSubmit={submit}>
      {recovery && !challengeId ? <label>Email<input className="au-input" type="email" autoComplete="email" required value={email} onChange={e => setEmail(e.target.value)} /></label> : <>
        <label>{text('Mã xác minh', 'Verification code')}<input className="au-input" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required value={code} onChange={e => setCode(e.target.value)} /></label>
        {recovery && <label>{text('Mật khẩu mới', 'New password')}<input className="au-input" type="password" autoComplete="new-password" minLength={8} required value={password} onChange={e => setPassword(e.target.value)} /></label>}
      </>}
      <button className="btn btn-primary" disabled={busy}>{busy ? text('Đang xử lý…', 'Working…') : challengeId ? text('Xác nhận', 'Confirm') : text('Gửi mã', 'Send code')}</button>
      {recovery && challengeId && <button type="button" className="btn btn-outline" disabled={busy} onClick={() => { setChallengeId(''); setCode(''); setPassword(''); setNotice('Chờ ít nhất 60 giây giữa hai lần gửi mã.'); }}>{text('Yêu cầu mã mới', 'Request a new code')}</button>}
    </form>}
    <Link to="/login">{text('Quay lại đăng nhập / nhận mã mới', 'Back to sign in / request another code')}</Link>
  </div></div>;
}
