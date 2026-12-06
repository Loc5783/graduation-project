import { useEffect, useRef, useState } from 'react';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { useLiveDevices } from '../../context/LiveDeviceContext.jsx';
import { apiRequest } from '../../services/authService.js';
import { matchWakeWord, WAKE_PHRASE } from './wakeWord.js';
import './HomeControlPanel.css';

const FAN_REASON = {
  gas: ['Có gas', 'Gas detected'], temperature: ['Nhiệt độ cao', 'High temperature'], manual: ['Điều khiển tay', 'Manual'],
  idle: ['Bình thường', 'Normal'], 'sensor-offline': ['Mất cảm biến bếp', 'Kitchen sensor offline']
};
const AI_STATE = {
  starting: ['Đang khởi động', 'Starting'], listening: ['Đang nghe', 'Listening'],
  speaking: ['Đang nói', 'Speaking'], speaker: ['Chế độ loa', 'Speaker mode']
};
// Trạng thái gạt tạm thời được giữ tối đa chừng này nếu thiết bị chưa xác nhận.
const OPTIMISTIC_MS = 5000;
const formatNumber = (value, en) => Number.isFinite(value) ? new Intl.NumberFormat(en ? 'en-US' : 'vi-VN', {maximumFractionDigits: 2}).format(value) : '—';

function useCommand(deviceId, en, refresh) {
  const [pending, setPending] = useState(null);
  const [message, setMessage] = useState(null);
  async function send(command, { quiet = false } = {}) {
    setPending(command);
    setMessage(null);
    try {
      const res = await apiRequest(`/api/live-devices/${deviceId}/command`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ command })
      });
      if (res.success) {
        // ESP gửi telemetry ngay sau khi chạy lệnh: tải lại sớm thay vì chờ vòng hỏi.
        setTimeout(refresh, 250);
        setTimeout(refresh, 900);
        if (!quiet) setMessage({ ok: true, text: en ? 'Sent. Waiting for the device to confirm…' : 'Đã gửi. Chờ thiết bị xác nhận…' });
        return true;
      }
      if (res.status === 403) setMessage({ ok: false, text: en ? 'Only the device owner can control it.' : 'Chỉ chủ thiết bị mới được điều khiển.' });
      else setMessage({ ok: false, text: res.message || (en ? 'Could not send the command.' : 'Không gửi được lệnh.') });
    } catch {
      setMessage({ ok: false, text: en ? 'Server unreachable.' : 'Không kết nối được máy chủ.' });
    } finally {
      setPending(null);
    }
    return false;
  }
  return { send, pending, message };
}

function Row({ label, children }) {
  return <div className="hc-row"><dt>{label}</dt><dd>{children}</dd></div>;
}

/** Nút gạt kiểu iOS, dùng màu của theme hiện tại. */
function Toggle({ checked, onChange, disabled, label }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      className={`hc-switch ${checked ? 'is-on' : ''}`}
      onClick={() => onChange(!checked)}
    >
      <span className="hc-switch-thumb" aria-hidden="true" />
    </button>
  );
}

function LightsBody({ data, send, pending, en }) {
  const rooms = Array.isArray(data.rooms) ? data.rooms : [];
  // index -> { on, at }: trạng thái vừa gạt, hiện ngay trong lúc chờ ESP xác nhận.
  const [optimistic, setOptimistic] = useState({});

  useEffect(() => {
    setOptimistic((prev) => {
      const next = {};
      for (const [index, item] of Object.entries(prev)) {
        const room = rooms.find((r) => String(r.index) === index);
        if (room && room.on !== item.on && Date.now() - item.at < OPTIMISTIC_MS) next[index] = item;
      }
      return Object.keys(next).length === Object.keys(prev).length ? prev : next;
    });
  }, [data]); // eslint-disable-line react-hooks/exhaustive-deps

  // Hết hạn chờ thì bỏ trạng thái tạm (thiết bị không phản hồi -> nút trở về trạng thái thật).
  useEffect(() => {
    if (!Object.keys(optimistic).length) return undefined;
    const timer = setTimeout(() => setOptimistic((prev) => {
      const next = Object.fromEntries(Object.entries(prev).filter(([, item]) => Date.now() - item.at < OPTIMISTIC_MS));
      return next;
    }), OPTIMISTIC_MS);
    return () => clearTimeout(timer);
  }, [optimistic]);

  const isOn = (room) => optimistic[room.index]?.on ?? Boolean(room.on);
  const onCount = rooms.filter(isOn).length;
  const allOn = rooms.length > 0 && onCount === rooms.length;

  async function apply(command, changes) {
    const at = Date.now();
    setOptimistic((prev) => ({ ...prev, ...Object.fromEntries(changes.map(([index, on]) => [index, { on, at }])) }));
    const ok = await send(command, { quiet: true });
    if (!ok) {
      setOptimistic((prev) => {
        const next = { ...prev };
        for (const [index] of changes) delete next[index];
        return next;
      });
    }
  }

  const setAll = (on) => apply(`ALL:${on ? 1 : 0}`, rooms.map((r) => [r.index, on]));
  const setRoom = (room, on) => apply(`ROOM:${room.index}:${on ? 1 : 0}`, [[room.index, on]]);

  return (
    <ul className="hc-rooms hc-switch-list">
      <li className={`hc-room-all ${allOn ? 'is-on' : ''}`}>
        <span className="hc-room-name">
          <strong>{en ? 'All lights' : 'Tất cả đèn'}</strong>
          <span className="hc-room-state">{en ? `${onCount}/${rooms.length} on` : `${onCount}/${rooms.length} khu vực đang sáng`}</span>
        </span>
        <Toggle checked={allOn} onChange={setAll} disabled={!rooms.length || Boolean(pending)}
          label={en ? 'Turn all lights on or off' : 'Bật hoặc tắt tất cả đèn'} />
      </li>
      {rooms.map((room) => {
        const label = room.name || room.id || `#${room.index}`;
        const on = isOn(room);
        return (
          <li key={room.index} className={on ? 'is-on' : ''}>
            <span className="hc-bulb" aria-hidden="true" />
            <span className="hc-room-name">
              {label}
              <span className="hc-room-state">{on ? (en ? 'On' : 'Đang sáng') : (en ? 'Off' : 'Tắt')}</span>
            </span>
            <Toggle checked={on} onChange={(next) => setRoom(room, next)} disabled={Boolean(pending)} label={label} />
          </li>
        );
      })}
    </ul>
  );
}

function FanBody({ data, send, pending, en }) {
  const modes = [['auto', en ? 'Auto' : 'Tự động'], ['ON', en ? 'On' : 'Bật'], ['OFF', en ? 'Off' : 'Tắt']];
  const active = data.mode === 'on' ? 'ON' : data.mode === 'off' ? 'OFF' : 'auto';
  const reason = FAN_REASON[data.reason]?.[en ? 1 : 0] || data.reason || '—';
  return (
    <>
      <dl className="hc-list">
        <Row label={en ? 'Fan' : 'Quạt'}><strong className={data.on ? 'hc-on' : ''}>{data.on ? (en ? 'Running' : 'Đang chạy') : (en ? 'Stopped' : 'Đang tắt')}</strong></Row>
        <Row label={en ? 'Reason' : 'Lý do'}>{reason}</Row>
        <Row label={en ? 'Kitchen gas (ADC)' : 'Gas bếp (ADC)'}>{formatNumber(data.gasRaw, en)}</Row>
        <Row label={en ? 'Kitchen temperature' : 'Nhiệt độ bếp'}>{typeof data.temperature === 'number' ? `${formatNumber(data.temperature, en)} °C` : '—'}</Row>
      </dl>
      <div className="hc-actions" role="group" aria-label={en ? 'Fan mode' : 'Chế độ quạt'}>
        {modes.map(([cmd, label]) => (
          <button key={cmd} type="button" aria-pressed={active === cmd} disabled={!!pending}
            className={`btn btn-sm ${active === cmd ? 'btn-primary' : 'btn-outline'}`} onClick={() => send(cmd)}>{label}</button>
        ))}
      </div>
    </>
  );
}

function AiNhaBody({ data, send, pending, en }) {
  const tones = [['ready', en ? 'Ready' : 'Sẵn sàng'], ['ok', 'OK'], ['fail', en ? 'Fail' : 'Lỗi'], ['timeout', en ? 'Timeout' : 'Hết giờ']];
  const [voiceActive, setVoiceActive] = useState(false);
  const [awakeUntil, setAwakeUntil] = useState(0);
  const [heardText, setHeardText] = useState('');
  const [replyText, setReplyText] = useState('');
  const [replyOk, setReplyOk] = useState(true);
  const [typedCmd, setTypedCmd] = useState('');
  const [busy, setBusy] = useState(false);
  const recognitionRef = useRef(null);
  const awakeRef = useRef(0);
  const busyRef = useRef(false);

  const runAssistantText = async (text) => {
    const clean = String(text || '').trim();
    if (!clean || busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    try {
      const res = await apiRequest('/api/ai-assistant/command', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: clean })
      });
      const msg = res?.message || res?.data?.replyText || (res?.success ? 'Đã thực hiện.' : 'Không hiểu lệnh.');
      setReplyText(msg);
      setReplyOk(Boolean(res?.success));
      return Boolean(res?.success);
    } catch {
      setReplyText(en ? 'Could not reach assistant.' : 'Không kết nối được trợ lý AI.');
      setReplyOk(false);
      return false;
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  useEffect(() => {
    return () => {
      awakeRef.current = 0;
      try { recognitionRef.current?.stop(); } catch { /* ignore */ }
    };
  }, []);

  const toggleVoice = () => {
    if (voiceActive) {
      try { recognitionRef.current?.stop(); } catch { /* ignore */ }
      recognitionRef.current = null;
      awakeRef.current = 0;
      setAwakeUntil(0);
      setVoiceActive(false);
      return;
    }
    const SR = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition);
    if (!SR) {
      setReplyText(en ? 'Browser does not support SpeechRecognition. Type a command below.' : 'Trình duyệt không hỗ trợ micro. Hãy gõ hoặc bấm lệnh bên dưới.');
      setReplyOk(false);
      return;
    }
    const rec = new SR();
    rec.lang = 'vi-VN';
    rec.continuous = true;
    rec.interimResults = false;
    rec.onresult = async (ev) => {
      const last = ev.results?.[ev.results.length - 1];
      const transcript = last?.[0]?.transcript?.trim();
      if (!transcript) return;
      setHeardText(transcript);
      // Bắt cả tên bị nghe nhầm ("Hello dép", "Hello giắc"...); backend chỉ nhận phần đã chuẩn hóa.
      const afterWake = matchWakeWord(transcript);
      if (afterWake !== null) {
        if (!afterWake) {
          setReplyText('Đang gọi trợ lý AI...');
          const ok = await runAssistantText(WAKE_PHRASE);
          if (!ok) return;
          const until = Date.now() + 10000;
          awakeRef.current = until;
          setAwakeUntil(until);
          setTimeout(() => {
            if (awakeRef.current === until) {
              awakeRef.current = 0;
              setAwakeUntil(0);
              setReplyText('Hết thời gian chờ lệnh. Hãy nói “Hello Jack” lần nữa.');
            }
          }, 10000);
          return;
        }
        awakeRef.current = 0;
        setAwakeUntil(0);
        await runAssistantText(afterWake);
      } else if (Date.now() < awakeRef.current) {
        awakeRef.current = 0;
        setAwakeUntil(0);
        await runAssistantText(transcript);
      }
    };
    rec.onend = () => {
      if (recognitionRef.current === rec) {
        try { rec.start(); } catch { setVoiceActive(false); }
      }
    };
    rec.onerror = (event) => {
      if (event.error === 'no-speech') return;
      recognitionRef.current = null;
      setVoiceActive(false);
      setReplyOk(false);
      setReplyText(event.error === 'not-allowed' || event.error === 'service-not-allowed'
        ? 'Micro bị từ chối. Hãy cấp quyền micro cho trang web rồi thử lại.'
        : 'Nhận diện giọng nói bị gián đoạn. Hãy bật micro lại hoặc nhập lệnh bằng bàn phím.');
      try { rec.stop(); } catch { /* ignore */ }
    };
    recognitionRef.current = rec;
    try {
      rec.start();
      setVoiceActive(true);
      setReplyText('Đang bật mic nghe "Hello Jack"...');
    } catch {
      setReplyText('Không bật được micro.');
      setReplyOk(false);
      recognitionRef.current = null;
    }
  };

  const quickCmds = ['Mở cửa chính', 'Khóa cửa chính', 'Mở cửa sổ', 'Đóng cửa sổ', 'Bật đèn phòng ngủ', 'Tắt đèn phòng ngủ', 'Bật tất cả đèn', 'Tắt tất cả đèn', 'Bật quạt', 'Tắt quạt'];

  return (
    <>
      <dl className="hc-list">
        <Row label={en ? 'AI Wake Word' : 'Nhận diện AI'}><strong>Jack (Hello Jack)</strong></Row>
        <Row label={en ? 'State' : 'Trạng thái'}><strong>{AI_STATE[data.state]?.[en ? 1 : 0] || data.state || '—'}</strong></Row>
        <Row label={en ? 'Noise floor' : 'Mức ồn nền'}>{formatNumber(data.noiseFloor, en)}</Row>
      </dl>
      <p className="hc-hint">{en
        ? 'The browser microphone hears your command; the ESP speaker speaks the reply.'
        : 'Micro trên trình duyệt nghe lệnh; loa ESP phát lời đáp của Jack.'}</p>

      <div className="hc-actions" style={{ marginTop: 10 }}>
        <button type="button" className={`btn btn-sm ${voiceActive ? 'btn-primary' : 'btn-outline'}`} onClick={toggleVoice}>
          {voiceActive ? (Date.now() < awakeUntil ? 'Đang chờ lệnh...' : 'Đang nghe "Hello Jack" (Bấm tắt)') : 'Bật mic "Hello Jack"'}
        </button>
      </div>
      {heardText && <p className="hc-hint" style={{ marginTop: 6 }}>Nghe được: <strong>{heardText}</strong></p>}
      {replyText && <p className={`hc-message ${replyOk ? 'is-ok' : 'is-error'}`} role="status">{replyText}</p>}

      <form
        onSubmit={(e) => { e.preventDefault(); const t = typedCmd; setTypedCmd(''); void runAssistantText(t); }}
        style={{ display: 'flex', gap: 8, marginTop: 10 }}
      >
        <input
          type="text"
          value={typedCmd}
          onChange={(e) => setTypedCmd(e.target.value)}
          placeholder="Nhập lệnh (vd: Hello Jack bật đèn phòng ngủ)"
          style={{ flex: 1, padding: '8px 10px', borderRadius: 8, border: '1px solid var(--border, #cbd5e1)' }}
        />
        <button type="submit" className="btn btn-primary btn-sm" disabled={busy || !typedCmd.trim()}>Gửi</button>
      </form>

      <div className="hc-actions" style={{ marginTop: 8 }}>
        {quickCmds.map((q) => (
          <button key={q} type="button" className="btn btn-outline btn-sm" disabled={busy} onClick={() => void runAssistantText(q)}>{q}</button>
        ))}
      </div>

      <p className="hc-hint">{en ? 'Play a test tone on the speaker:' : 'Phát thử âm báo trên loa:'}</p>
      <div className="hc-actions">
        {tones.map(([tone, label]) => (
          <button key={tone} type="button" className="btn btn-outline btn-sm" disabled={!!pending} onClick={() => send(`TONE:${tone}`)}>{label}</button>
        ))}
      </div>
    </>
  );
}

const DOOR_EVENT = {
  unlock_pin: ['Mở bằng mã số', 'Unlocked with PIN'], unlock_fingerprint: ['Mở bằng vân tay', 'Unlocked with fingerprint'],
  unlock_card: ['Mở bằng thẻ từ', 'Unlocked with card'], unlock_exit: ['Mở bằng nút trong nhà', 'Unlocked from inside'],
  unlock_remote: ['Mở từ web/app', 'Unlocked remotely'], lock_remote: ['Chốt từ web/app', 'Locked remotely'],
  lock_door_closed: ['Tự chốt khi cửa đóng', 'Auto-locked after closing'], lock_timeout: ['Tự chốt sau 10 giây', 'Auto-locked after 10 s'],
  lock_boot: ['Chốt khi khởi động', 'Locked at boot'], door_opened: ['Cửa vừa mở', 'Door opened'], door_closed: ['Cửa vừa đóng', 'Door closed'],
  forced_open: ['Cửa bị mở khi đang chốt', 'Forced open'], vibration: ['Rung mạnh', 'Strong vibration']
};

function DoorBody({ data, send, pending, en }) {
  const locked = data.locked === true;
  return (
    <>
      <dl className="hc-list">
        <Row label={en ? 'Lock' : 'Chốt'}><strong className={locked ? 'hc-on' : 'hc-warn'}>{locked ? (en ? 'Locked' : 'Đã chốt') : (en ? 'Unlocked' : 'Đang mở')}</strong></Row>
        <Row label={en ? 'Door' : 'Cửa'}>{data.doorOpen ? (en ? 'Open' : 'Đang mở') : (en ? 'Closed' : 'Đã đóng')}</Row>
        <Row label={en ? 'Last event' : 'Sự kiện gần nhất'}>{DOOR_EVENT[data.lastEvent]?.[en ? 1 : 0] || '—'}</Row>
      </dl>
      {data.forcedOpen && <p className="hc-hint hc-warn"><strong>{en ? 'ALARM: the door was opened while locked!' : 'BÁO ĐỘNG: cửa bị mở khi đang chốt!'}</strong></p>}
      {data.tamper && <p className="hc-hint hc-warn"><strong>{en ? 'ALARM: strong vibration on the door!' : 'BÁO ĐỘNG: cửa bị rung mạnh!'}</strong></p>}
      <div className="hc-actions" role="group" aria-label={en ? 'Lock control' : 'Điều khiển khóa'}>
        <button type="button" disabled={!!pending} className={`btn btn-sm ${locked ? 'btn-outline' : 'btn-primary'}`} onClick={() => send('unlock')}>{en ? 'Unlock' : 'Mở khóa'}</button>
        <button type="button" disabled={!!pending} className={`btn btn-sm ${locked ? 'btn-primary' : 'btn-outline'}`} onClick={() => send('lock')}>{en ? 'Lock' : 'Chốt cửa'}</button>
      </div>
    </>
  );
}

function BinBody({ data, en }) {
  const pct = typeof data.fillPercent === 'number' ? Number(data.fillPercent.toFixed(2)) : null;
  const LEVEL = { low: ['Ít rác', 'Low'], medium: ['Vừa', 'Medium'], full: ['Đầy', 'Full'], error: ['Lỗi cảm biến', 'Sensor error'] };
  const full = Number.isFinite(data.fillPercent) ? data.fillPercent >= 85 : data.full === true || data.level === 'full';
  return (
    <>
      <dl className="hc-list">
        <Row label={en ? 'Fill level' : 'Mức rác'}><strong className={full ? 'hc-warn' : ''}>{pct === null ? '—' : `${formatNumber(pct, en)}%`}</strong></Row>
        <Row label={en ? 'Status' : 'Trạng thái'}>{LEVEL[data.level]?.[en ? 1 : 0] || '—'}</Row>
        {typeof data.distanceCm === 'number' && data.distanceCm >= 0 && <Row label={en ? 'Distance' : 'Khoảng cách'}>{formatNumber(data.distanceCm, en)} cm</Row>}
      </dl>
      {full && <p className="hc-hint hc-warn"><strong>{en ? 'The bin is full. Please empty it.' : 'Thùng rác đã đầy. Hãy đổ rác.'}</strong></p>}
      {data.sensorOk === false && <p className="hc-hint hc-warn">{en ? 'Distance sensor error: check the HC-SR04 wiring.' : 'Lỗi cảm biến khoảng cách: kiểm tra dây HC-SR04.'}</p>}
    </>
  );
}

function WindowBody({ data, send, pending, en }) {
  const open = data.windowOpen === true;
  return (
    <>
      <dl className="hc-list">
        <Row label={en ? 'Window' : 'Cửa sổ'}><strong className={open ? 'hc-on' : ''}>{open ? (en ? 'Open' : 'Đang mở') : (en ? 'Closed' : 'Đã đóng')}</strong></Row>
        <Row label={en ? 'Motor' : 'Động cơ'}>{data.servo === 'open' ? (en ? 'Opened' : 'Đã mở') : data.servo === 'close' ? (en ? 'Closed' : 'Đã đóng') : (en ? 'Idle' : 'Đứng yên')}</Row>
        {data.closeFailed && <Row label={en ? 'Alert' : 'Cảnh báo'}><strong className="hc-warn">{en ? 'Close command sent but the window is still open' : 'Đã ra lệnh đóng nhưng cửa sổ vẫn mở'}</strong></Row>}
      </dl>
      <div className="hc-actions" role="group" aria-label={en ? 'Window control' : 'Điều khiển cửa sổ'}>
        <button type="button" disabled={!!pending} className="btn btn-sm btn-outline" onClick={() => send('open')}>{en ? 'Open window' : 'Mở cửa sổ'}</button>
        <button type="button" disabled={!!pending} className="btn btn-sm btn-primary" onClick={() => send('close')}>{en ? 'Close window' : 'Đóng cửa sổ'}</button>
      </div>
    </>
  );
}

const BODIES = { lights: LightsBody, fan: FanBody, 'ai-nha': AiNhaBody, 'window-sensor': WindowBody, 'smart-bin': BinBody, 'smart-door-lock': DoorBody };

export default function HomeControlPanel({ deviceId }) {
  const { lang } = useLanguage();
  const en = lang === 'en';
  const { devices, loading, error, refresh } = useLiveDevices();
  const { send, pending, message } = useCommand(deviceId, en, refresh || (() => {}));
  const device = devices.find((d) => d.id === deviceId);
  const Body = BODIES[deviceId];

  let notice = null;
  if (loading && !device) notice = en ? 'Loading…' : 'Đang tải…';
  else if (error) notice = en ? 'Cannot reach the server.' : 'Không lấy được dữ liệu từ máy chủ.';
  else if (!device) notice = en ? 'This device is not paired with your account.' : 'Thiết bị chưa ghép nối với tài khoản của bạn.';
  else if (device.collectionEnabled === false) notice = en ? 'Data collection is turned off for this device.' : 'Đã tắt thu thập dữ liệu của thiết bị này.';
  else if (!device.data) notice = en ? 'The device is disconnected. Check the ESP power and Wi-Fi.' : 'Thiết bị đang mất kết nối. Kiểm tra nguồn điện và Wi-Fi của ESP.';

  const online = device?.fresh === true;
  return (
    <section className="owner-area-container hc-panel" data-module={deviceId} aria-live="polite">
      <div className="hc-status">
        <span className={`hc-dot ${online ? 'is-online' : ''}`} aria-hidden="true" />
        {device?.simulated && online && <span className="hc-sim-badge">{en ? 'Simulated' : 'Giả lập'}</span>}
        {online
          ? (en ? 'Online' : 'Đang kết nối')
          : (en ? 'Offline: values below may be out of date' : 'Mất kết nối: số liệu bên dưới có thể đã cũ')}
        {typeof device?.data?.wifiRssi === 'number' && <span className="hc-rssi">Wi-Fi {device.data.wifiRssi} dBm</span>}
      </div>
      {device?.simulated && online && (
        <p className="hc-sim-note">{en
          ? 'These readings come from the simulator script, not real hardware. Commands go to the simulator.'
          : 'Số liệu do script giả lập tạo ra, không phải thiết bị thật. Lệnh bấm ở đây chỉ đi tới script giả lập.'}</p>
      )}
      {notice
        ? <p className="hc-notice">{notice}</p>
        : <Body data={device.data} send={send} pending={pending} en={en} />}
      {message && <p className={`hc-message ${message.ok ? 'is-ok' : 'is-error'}`} role="status">{message.text}</p>}
    </section>
  );
}
