import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { evaluateHomeCheck, HOME_CHECK_DEVICES } from '../utils/homeCheck';

// "Kiểm tra nhà" giống trang Tổng quan trên web: cửa sổ, cửa chính và mức khí.
const NAMES = {
  'window-sensor': 'Cửa sổ',
  'smart-door-lock': 'Cửa chính',
  'environment-sensor': 'Bếp thông minh'
};
const ICONS = {
  'window-sensor': 'browsers-outline',
  'smart-door-lock': 'lock-closed-outline',
  'environment-sensor': 'flame-outline'
};
const GROUPS = [
  { key: 'urgent', title: 'Cảnh báo cần chú ý ngay', color: '#dc2626', bg: '#fef2f2' },
  { key: 'action', title: 'Việc cần xử lý', color: '#d97706', bg: '#fffbeb' },
  { key: 'unknown', title: 'Chưa kiểm tra được', color: '#64748b', bg: '#f8fafc' },
  { key: 'normal', title: 'Bình thường theo lần đo mới', color: '#059669', bg: '#ecfdf5' }
];
const REASONS = {
  paused: 'Chưa có quyền đọc hoặc đang tạm dừng thu thập.',
  gateway: 'Chưa cập nhật được dữ liệu. Hệ thống sẽ tự thử lại.',
  broker: 'Chưa xác nhận được kết nối với mạng thiết bị.',
  offline: 'Thiết bị đã báo mất kết nối.',
  stale: 'Số đo đã cũ. Cần một lần đo mới.',
  empty: 'Chưa nhận được số đo.',
  waiting: 'Đang chờ số đo mới được xác nhận.',
  missing: 'Số đo chưa đủ để kết luận.',
  warmup: 'Cảm biến khí đang làm nóng.',
  gasDanger: 'Cảm biến khí báo mức nguy hiểm.',
  gasWarning: 'Cảm biến khí báo mức cảnh báo.',
  gasNormal: 'Mức khí trong ngưỡng bình thường của cảm biến.',
  alarm: 'Thiết bị đang báo động.',
  open: 'Đang mở. Hãy kiểm tra trước khi đi ngủ hoặc ra ngoài.',
  closed: 'Đã khép.',
  bolt: 'Cửa đã khép. Chưa xác nhận chốt khóa.'
};
const GUIDANCE = {
  bolt: 'Kiểm tra chốt khóa trực tiếp trước khi đi ngủ hoặc ra ngoài.',
  offline: 'Kiểm tra nguồn điện và kết nối của thiết bị.',
  missing: 'Mở trang thiết bị để xem những thông tin còn thiếu.',
  stale: 'Chờ số đo mới hoặc kiểm tra thiết bị trực tiếp.',
  warmup: 'Chờ cảm biến hoàn tất khởi động để kiểm tra mức khí.',
  paused: 'Chủ thiết bị có thể kiểm tra quyền chia sẻ và cài đặt thu thập.'
};

export default function HomeCheckCard({ devices, liveData, loading, error, onSelectDevice }) {
  const rows = devices
    .filter((device) => HOME_CHECK_DEVICES.includes(device.id))
    .map((device) => {
      const live = liveData[device.id];
      const reading = live ? { ...live, data: live.hasData ? live.data : null } : undefined;
      return { device, ...evaluateHomeCheck(device, reading, loading, error) };
    });
  if (!rows.length) return null;

  return (
    <View style={styles.card} accessibilityLabel="Kiểm tra nhà">
      <Text style={styles.title}>Kiểm tra nhà</Text>
      <Text style={styles.subtitle}>
        Trước khi đi ngủ hoặc ra ngoài, xem tình trạng cửa và mức khí từ các thiết bị bạn có quyền theo dõi.
      </Text>
      {GROUPS.map((group) => {
        const items = rows.filter((row) => row.group === group.key);
        if (!items.length) return null;
        return (
          <View key={group.key} style={[styles.group, { backgroundColor: group.bg, borderLeftColor: group.color }]}>
            <Text style={[styles.groupTitle, { color: group.color }]}>{group.title}</Text>
            {items.map((row) => (
              <TouchableOpacity
                key={row.device.id}
                style={styles.row}
                onPress={() => onSelectDevice(row.device)}
                activeOpacity={0.7}
                accessibilityRole="button"
                accessibilityLabel={`Xem ${NAMES[row.device.id]}`}
              >
                <Ionicons name={ICONS[row.device.id]} size={20} color={group.color} style={styles.rowIcon} />
                <View style={styles.rowText}>
                  <Text style={styles.rowName}>{NAMES[row.device.id]}</Text>
                  <Text style={styles.rowReason}>{REASONS[row.reason]}</Text>
                  {GUIDANCE[row.reason] && <Text style={styles.rowHelp}>{GUIDANCE[row.reason]}</Text>}
                </View>
                <Ionicons name="chevron-forward" size={18} color="#94a3b8" />
              </TouchableOpacity>
            ))}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0'
  },
  title: { fontSize: 16, fontWeight: '700', color: '#1e293b' },
  subtitle: { fontSize: 12, color: '#64748b', marginTop: 4, marginBottom: 10 },
  group: { borderLeftWidth: 4, borderRadius: 10, padding: 10, marginTop: 8 },
  groupTitle: { fontSize: 13, fontWeight: '700', marginBottom: 4 },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 6 },
  rowIcon: { marginRight: 10 },
  rowText: { flex: 1 },
  rowName: { fontSize: 14, fontWeight: '600', color: '#0f172a' },
  rowReason: { fontSize: 13, color: '#334155', marginTop: 1 },
  rowHelp: { fontSize: 12, color: '#64748b', marginTop: 2 }
});
