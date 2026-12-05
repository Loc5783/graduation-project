import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator } from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useDevices } from '../context/DevicesContext';

/**
 * Bảng điều khiển cho thiết bị của firmware mới: Đèn 5 khu vực, Quạt bếp, AI Nhà.
 * Giống trang home-controls trên web: đọc /api/live-devices, gửi lệnh qua
 * POST /api/live-devices/:id/command (chỉ chủ sở hữu được gửi).
 */
export const CONTROLLABLE_DEVICES = ['lights', 'fan', 'ai-nha', 'window-sensor', 'smart-bin', 'smart-door-lock'];

const FAN_REASON = {
  gas: 'Có gas', temperature: 'Nhiệt độ cao', manual: 'Điều khiển tay',
  idle: 'Bình thường', 'sensor-offline': 'Mất cảm biến bếp'
};
const AI_STATE = { starting: 'Đang khởi động', listening: 'Đang nghe', speaking: 'Đang nói', speaker: 'Chế độ loa' };

function Btn({ label, onPress, disabled, primary, active, busy }) {
  const filled = primary || active;
  return (
    <TouchableOpacity
      style={[styles.btn, filled ? styles.btnPrimary : styles.btnOutline, disabled && styles.btnDisabled]}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled, selected: !!active }}
    >
      {busy ? (
        <ActivityIndicator size="small" color={filled ? '#ffffff' : '#0f766e'} />
      ) : (
        <Text style={[styles.btnText, filled ? styles.btnTextPrimary : styles.btnTextOutline]}>{label}</Text>
      )}
    </TouchableOpacity>
  );
}

function InfoRow({ label, value, highlight }) {
  return (
    <View style={styles.infoRow}>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={[styles.infoValue, highlight && styles.infoValueOn]}>{value}</Text>
    </View>
  );
}

function LightsBody({ data, send, pending, canControl }) {
  const rooms = Array.isArray(data.rooms) ? data.rooms : [];
  const onCount = rooms.filter((r) => r.on).length;
  return (
    <>
      <Text style={styles.summary}>{onCount}/{rooms.length} khu vực đang sáng</Text>
      <View style={styles.actions}>
        <Btn label="Bật tất cả" primary onPress={() => send('ALL:1')} disabled={!canControl || !!pending} busy={pending === 'ALL:1'} />
        <Btn label="Tắt tất cả" onPress={() => send('ALL:0')} disabled={!canControl || !!pending} busy={pending === 'ALL:0'} />
      </View>
      {rooms.map((room) => {
        const label = room.name || room.id || `Khu ${room.index + 1}`;
        const cmd = `ROOM:${room.index}:${room.on ? 0 : 1}`;
        return (
          <View key={room.index} style={[styles.roomRow, room.on && styles.roomRowOn]}>
            <MaterialCommunityIcons
              name={room.on ? 'lightbulb-on' : 'lightbulb-outline'}
              size={26}
              color={room.on ? '#f59e0b' : '#94a3b8'}
            />
            <View style={styles.roomText}>
              <Text style={styles.roomName}>{label}</Text>
              <Text style={styles.roomState}>{room.on ? 'Đang sáng' : 'Tắt'}</Text>
            </View>
            <Btn
              label={room.on ? 'Tắt' : 'Bật'}
              active={!room.on}
              onPress={() => send(cmd)}
              disabled={!canControl || !!pending}
              busy={pending === cmd}
            />
          </View>
        );
      })}
    </>
  );
}

function FanBody({ data, send, pending, canControl }) {
  const modes = [['auto', 'Tự động'], ['ON', 'Bật'], ['OFF', 'Tắt']];
  const active = data.mode === 'on' ? 'ON' : data.mode === 'off' ? 'OFF' : 'auto';
  return (
    <>
      <InfoRow label="Quạt" value={data.on ? 'Đang chạy' : 'Đang tắt'} highlight={data.on} />
      <InfoRow label="Lý do" value={FAN_REASON[data.reason] || data.reason || '—'} />
      <InfoRow label="Gas bếp (ADC)" value={data.gasRaw ?? '—'} />
      <InfoRow label="Nhiệt độ bếp" value={typeof data.temperature === 'number' ? `${data.temperature} °C` : '—'} />
      <Text style={styles.hint}>Chế độ quạt:</Text>
      <View style={styles.actions}>
        {modes.map(([cmd, label]) => (
          <Btn key={cmd} label={label} active={active === cmd} onPress={() => send(cmd)}
            disabled={!canControl || !!pending} busy={pending === cmd} />
        ))}
      </View>
    </>
  );
}

function AiNhaBody({ data, send, pending, canControl }) {
  const tones = [['ready', 'Sẵn sàng'], ['ok', 'OK'], ['fail', 'Lỗi'], ['timeout', 'Hết giờ']];
  return (
    <>
      <InfoRow label="Trạng thái" value={AI_STATE[data.state] || data.state || '—'} />
      <InfoRow label="Mức ồn nền" value={data.noiseFloor ?? '—'} />
      <Text style={styles.hint}>Phát thử âm báo trên loa:</Text>
      <View style={styles.actions}>
        {tones.map(([tone, label]) => {
          const cmd = `TONE:${tone}`;
          return (
            <Btn key={tone} label={label} onPress={() => send(cmd)}
              disabled={!canControl || !!pending} busy={pending === cmd} />
          );
        })}
      </View>
    </>
  );
}

const DOOR_EVENT = {
  unlock_pin: 'Mở bằng mã số', unlock_fingerprint: 'Mở bằng vân tay', unlock_card: 'Mở bằng thẻ từ',
  unlock_exit: 'Mở bằng nút trong nhà', unlock_remote: 'Mở từ web/app', lock_remote: 'Chốt từ web/app',
  lock_door_closed: 'Tự chốt khi cửa đóng', lock_timeout: 'Tự chốt sau 10 giây', lock_boot: 'Chốt khi khởi động',
  door_opened: 'Cửa vừa mở', door_closed: 'Cửa vừa đóng', forced_open: 'Cửa bị mở khi đang chốt', vibration: 'Rung mạnh'
};

function DoorBody({ data, send, pending, canControl }) {
  const locked = data.locked === true;
  return (
    <>
      <InfoRow label="Chốt" value={locked ? 'Đã chốt' : 'Đang mở'} highlight={!locked} />
      <InfoRow label="Cửa" value={data.doorOpen ? 'Đang mở' : 'Đã đóng'} />
      <InfoRow label="Sự kiện gần nhất" value={DOOR_EVENT[data.lastEvent] || '—'} />
      {data.forcedOpen && <Text style={styles.warn}>BÁO ĐỘNG: cửa bị mở khi đang chốt!</Text>}
      {data.tamper && <Text style={styles.warn}>BÁO ĐỘNG: cửa bị rung mạnh!</Text>}
      <View style={styles.actions}>
        <Btn label="Mở khóa" active={!locked} onPress={() => send('unlock')} disabled={!canControl || !!pending} busy={pending === 'unlock'} />
        <Btn label="Chốt cửa" active={locked} onPress={() => send('lock')} disabled={!canControl || !!pending} busy={pending === 'lock'} />
      </View>
    </>
  );
}

function BinBody({ data }) {
  const LEVEL = { low: 'Ít rác', medium: 'Vừa', full: 'Đầy', error: 'Lỗi cảm biến' };
  const pct = typeof data.fillPercent === 'number' ? `${Math.round(data.fillPercent)}%` : '—';
  const full = data.full === true || data.level === 'full';
  return (
    <>
      <InfoRow label="Mức rác" value={pct} highlight={full} />
      <InfoRow label="Trạng thái" value={LEVEL[data.level] || '—'} />
      {full && <Text style={styles.warn}>Thùng rác đã đầy. Hãy đổ rác.</Text>}
      {data.sensorOk === false && <Text style={styles.warn}>Lỗi cảm biến khoảng cách: kiểm tra dây HC-SR04.</Text>}
    </>
  );
}

function WindowBody({ data, send, pending, canControl }) {
  const open = data.windowOpen === true;
  const motor = data.servo === 'open' ? 'Đã mở' : data.servo === 'close' ? 'Đã đóng' : 'Đứng yên';
  return (
    <>
      <InfoRow label="Cửa sổ" value={open ? 'Đang mở' : 'Đã đóng'} />
      <InfoRow label="Động cơ" value={motor} />
      {data.closeFailed && <Text style={styles.warn}>Đã ra lệnh đóng nhưng cửa sổ vẫn mở.</Text>}
      <View style={styles.actions}>
        <Btn label="Mở cửa sổ" onPress={() => send('open')} disabled={!canControl || !!pending} busy={pending === 'open'} />
        <Btn label="Đóng cửa sổ" primary onPress={() => send('close')} disabled={!canControl || !!pending} busy={pending === 'close'} />
      </View>
    </>
  );
}

const BODIES = { lights: LightsBody, fan: FanBody, 'ai-nha': AiNhaBody, 'window-sensor': WindowBody, 'smart-bin': BinBody, 'smart-door-lock': DoorBody };

export default function HomeControlPanel({ device }) {
  const { liveData, sendDeviceCommand } = useDevices();
  const [pending, setPending] = useState(null);
  const [message, setMessage] = useState(null);

  const Body = BODIES[device.id];
  if (!Body) return null;

  const live = liveData[device.id];
  const data = live?.data;
  const online = Boolean(live?.brokerConnected && live?.fresh);
  const canControl = device.access === 'owner';
  const hasData = data && Object.keys(data).length > 0;

  async function send(command) {
    setPending(command);
    setMessage(null);
    try {
      const res = await sendDeviceCommand(device.id, command);
      if (res.success) setMessage({ ok: true, text: 'Đã gửi. Chờ thiết bị xác nhận…' });
      else if (res.status === 403) setMessage({ ok: false, text: 'Chỉ chủ thiết bị mới được điều khiển.' });
      else if (res.status === 0) setMessage({ ok: false, text: 'Không kết nối được máy chủ.' });
      else setMessage({ ok: false, text: res.message || 'Không gửi được lệnh.' });
    } finally {
      setPending(null);
    }
  }

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>Điều khiển</Text>
        <View style={[styles.statusPill, online ? styles.statusOn : styles.statusOff]}>
          <View style={[styles.dot, { backgroundColor: online ? '#16a34a' : '#dc2626' }]} />
          <Text style={[styles.statusText, { color: online ? '#166534' : '#991b1b' }]}>
            {online ? 'Đang kết nối' : 'Mất kết nối'}
          </Text>
        </View>
      </View>
      {typeof data?.wifiRssi === 'number' && <Text style={styles.rssi}>Wi-Fi {data.wifiRssi} dBm</Text>}
      {!online && hasData && <Text style={styles.warn}>Số liệu bên dưới có thể đã cũ.</Text>}
      {!canControl && (
        <View style={styles.viewerNote}>
          <Ionicons name="eye-outline" size={14} color="#64748b" />
          <Text style={styles.viewerNoteText}>Bạn chỉ có quyền xem. Chỉ chủ thiết bị mới được điều khiển.</Text>
        </View>
      )}

      {hasData ? (
        <Body data={data} send={send} pending={pending} canControl={canControl} />
      ) : (
        <Text style={styles.notice}>Thiết bị đang mất kết nối. Kiểm tra nguồn điện và Wi-Fi của ESP.</Text>
      )}

      {message && (
        <Text style={[styles.message, message.ok ? styles.messageOk : styles.messageErr]}>{message.text}</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#ffffff', borderRadius: 16, padding: 16, marginBottom: 16,
    borderWidth: 1, borderColor: '#e2e8f0'
  },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 },
  title: { fontSize: 16, fontWeight: '700', color: '#1e293b' },
  statusPill: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  statusOn: { backgroundColor: '#dcfce7' },
  statusOff: { backgroundColor: '#fee2e2' },
  dot: { width: 8, height: 8, borderRadius: 4, marginRight: 6 },
  statusText: { fontSize: 12, fontWeight: '600' },
  rssi: { fontSize: 12, color: '#64748b', marginBottom: 6 },
  warn: { fontSize: 12, color: '#b45309', marginBottom: 6 },
  viewerNote: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8 },
  viewerNoteText: { fontSize: 12, color: '#64748b', flex: 1 },
  summary: { fontSize: 14, color: '#334155', marginBottom: 10 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  btn: { minHeight: 40, minWidth: 72, paddingHorizontal: 14, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  btnPrimary: { backgroundColor: '#0f766e' },
  btnOutline: { borderWidth: 1, borderColor: '#0f766e', backgroundColor: '#ffffff' },
  btnDisabled: { opacity: 0.5 },
  btnText: { fontSize: 14, fontWeight: '600' },
  btnTextPrimary: { color: '#ffffff' },
  btnTextOutline: { color: '#0f766e' },
  roomRow: {
    flexDirection: 'row', alignItems: 'center', padding: 12, borderRadius: 12,
    backgroundColor: '#f8fafc', marginBottom: 8, borderWidth: 1, borderColor: '#e2e8f0'
  },
  roomRowOn: { backgroundColor: '#fffbeb', borderColor: '#fde68a' },
  roomText: { flex: 1, marginLeft: 12 },
  roomName: { fontSize: 15, fontWeight: '600', color: '#1e293b' },
  roomState: { fontSize: 12, color: '#64748b', marginTop: 2 },
  infoRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#f1f5f9' },
  infoLabel: { fontSize: 14, color: '#64748b' },
  infoValue: { fontSize: 14, fontWeight: '600', color: '#1e293b' },
  infoValueOn: { color: '#0f766e' },
  hint: { fontSize: 13, color: '#475569', marginTop: 12, marginBottom: 8 },
  notice: { fontSize: 14, color: '#64748b', paddingVertical: 8 },
  message: { fontSize: 13, marginTop: 4 },
  messageOk: { color: '#166534' },
  messageErr: { color: '#b91c1c' }
});
