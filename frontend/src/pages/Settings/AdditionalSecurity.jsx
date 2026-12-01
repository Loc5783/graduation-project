import '../../styles/securityForms.css';
import { useEffect, useState } from 'react';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { useNavigate } from 'react-router-dom';
import { apiRequest } from '../../services/authService.js';
import { useAuthContext } from '../../context/AuthContext.jsx';

export default function AdditionalSecurity() {
  const { lang } = useLanguage();
  const text = (vi, en) => lang === 'en' ? en : vi;
  const [status, setStatus] = useState(null);
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [challenge, setChallenge] = useState(null);
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const { checkSession } = useAuthContext();
  const navigate = useNavigate();
  useEffect(() => { let active = true; apiRequest('/api/account/security').then(r => { if (active) { if (r.success) setStatus(r.data); else setNotice(r.message); } }); return () => { active = false; }; }, []);
  async function submit(e) {
    e.preventDefault(); setBusy(true);
    try {
      const enabled = challenge ? challenge.enabled : !status.twoFactorEnabled;
      const r = await apiRequest(`/api/account/security/${challenge ? 'confirm' : 'request'}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ enabled, password, code, challengeId: challenge?.challengeId }) });
      setNotice(r.message || (r.success ? 'Đã gửi mã đến email. Mã có hiệu lực 10 phút.' : 'Không thể thực hiện.'));
      if (!r.success) return;
      setPassword('');
      if (!challenge) setChallenge({ ...r.data, enabled });
      else { await checkSession(); navigate('/login', { replace: true, state: { notice: 'Đã cập nhật bảo mật. Vui lòng đăng nhập lại.' } }); }
    } catch { setNotice(text('Không thể kết nối. Vui lòng thử lại.', 'Connection failed. Please try again.')); } finally { setBusy(false); }
  }
  return <section className="security-card additional-security-card"><h3>{text('Bảo mật bổ sung', 'Additional security')}</h3>
    {notice && <p role="status">{notice}</p>}
    {status && <><p>{text('Xác thực hai bước qua email:', 'Email two-step verification:')} <strong>{status.twoFactorEnabled ? text('Đã bật', 'Enabled') : text('Chưa bật', 'Disabled')}</strong>{status.twoFactorRequired && text(' (bắt buộc)', ' (required)')}</p>
      <p>{text('Tự đăng xuất sau', 'Automatic logout after')} {status.idleTimeoutMs / 60000} {text('phút không hoạt động. Áp dụng cả trên máy chủ.', 'minutes of inactivity, enforced by the server.')}</p>
      {!status.twoFactorRequired && <form onSubmit={submit}>
        {challenge ? <label>{text('Mã email', 'Email code')}<input className="au-input" required pattern="[0-9]{6}" maxLength={6} inputMode="numeric" autoComplete="one-time-code" value={code} onChange={e => setCode(e.target.value)} /></label> : <label>{text('Mật khẩu hiện tại', 'Current password')}<input className="au-input" type="password" autoComplete="current-password" required value={password} onChange={e => setPassword(e.target.value)} /></label>}
        <button className="btn btn-primary" disabled={busy}>{busy ? text('Đang xử lý…', 'Working…') : challenge ? text('Xác nhận thay đổi', 'Confirm change') : status.twoFactorEnabled ? text('Yêu cầu tắt 2FA', 'Disable 2FA') : text('Yêu cầu bật 2FA', 'Enable 2FA')}</button>
        {challenge && <button type="button" className="btn btn-outline" disabled={busy} onClick={() => { setChallenge(null); setCode(''); }}>{text('Hủy / gửi lại', 'Cancel / resend')}</button>}
      </form>}
    </>}
  </section>;
}
