import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useDevices } from '../context/DevicesContext';
import { getEnvironmentStatus } from '../utils/environmentStatus';
import { formatMeasurement } from '../utils/formatMeasurement';

const DEVICE_CONFIG = {
  'smart-bin': {
    name: 'Thùng rác thông minh',
    iconName: 'trash-can-outline',
    iconFamily: 'MaterialCommunityIcons',
    color: '#059669'
  },
  'smart-door-lock': {
    name: 'Khóa cửa thông minh',
    iconName: 'lock-closed-outline',
    iconFamily: 'Ionicons',
    color: '#2563eb'
  },
  'environment-sensor': {
    name: 'Bếp thông minh',
    iconName: 'flame-outline',
    iconFamily: 'Ionicons',
    color: '#10b981'
  },
  'window-sensor': {
    name: 'Cửa sổ thông minh',
    iconName: 'window-closed-variant',
    iconFamily: 'MaterialCommunityIcons',
    color: '#8b5cf6'
  },
  'smart-speaker': {
    name: 'Trợ lí AI Jack',
    iconName: 'mic-outline',
    iconFamily: 'Ionicons',
    color: '#7c3aed'
  },
  lights: {
    name: 'Đèn 5 khu vực',
    iconName: 'lightbulb-group-outline',
    iconFamily: 'MaterialCommunityIcons',
    color: '#f59e0b'
  },
  fan: {
    name: 'Bếp thông minh',
    iconName: 'fan',
    iconFamily: 'MaterialCommunityIcons',
    color: '#0ea5e9'
  },
  'ai-nha': {
    name: 'Trợ lí AI Jack',
    iconName: 'mic-outline',
    iconFamily: 'Ionicons',
    color: '#7c3aed'
  }
};

export default function DeviceCard({ device, onPress }) {
  const { liveData } = useDevices();

  const config = DEVICE_CONFIG[device.id] || {
    name: device.id,
    iconName: 'hardware-chip-outline',
    iconFamily: 'Ionicons',
    color: '#6b7280'
  };

  const isOwner = device.access === 'owner';
  const live = liveData[device.id];
  const isOnline = Boolean(live?.brokerConnected && live?.fresh);
  const data = live?.data || {};
  const hasData = Boolean(live?.hasData && Object.keys(data).length > 0);
  const fanLive = device.id === 'environment-sensor' ? liveData.fan : null;
  const fanData = fanLive?.data || {};
  const hasFanData = Boolean(fanLive?.hasData && Object.keys(fanData).length > 0);
  const speakerLive = device.id === 'ai-nha' ? liveData['smart-speaker'] : null;
  const speakerData = speakerLive?.data || {};
  const hasAnyData = hasData || hasFanData || Boolean(speakerLive?.hasData && Object.keys(speakerData).length > 0);

  // Render thông số viễn trắc tùy theo loại thiết bị
  const renderTelemetry = () => {
    switch (device.id) {
      case 'environment-sensor': {
        const gasStatus = hasData
          ? getEnvironmentStatus({ ...live, fresh: true, brokerConnected: true })
          : { code: 'UNKNOWN', text: '--', color: '#64748b' };
        const fanText = !hasFanData || fanData.on == null
          ? '--'
          : `${fanData.on ? 'Đang chạy' : 'Đang tắt'} (${fanData.mode === 'on' ? 'Bật tay' : fanData.mode === 'off' ? 'Tắt tay' : 'Tự động'})`;

        return (
          <View style={styles.telemetryGrid}>
            <View style={styles.telemetryItem}>
              <Text style={styles.metricLabel}>Khí gas:</Text>
              {hasData ? (
                <View style={[styles.gasBadge, { backgroundColor: gasStatus.color }]}>
                  <Text style={styles.gasBadgeText}>{gasStatus.text}</Text>
                </View>
              ) : (
                <Text style={styles.metricValue}>--</Text>
              )}
            </View>
            <View style={styles.metricRow}>
              <Text style={styles.metricLabel}>Nhiệt độ:</Text>
              <Text style={styles.metricValue}>{hasData && data.temperature != null ? `${formatMeasurement(data.temperature)}°C` : '--'}</Text>
            </View>
            <View style={styles.metricRow}>
              <Text style={styles.metricLabel}>Độ ẩm:</Text>
              <Text style={styles.metricValue}>{hasData && data.humidity != null ? `${formatMeasurement(data.humidity)}%` : '--'}</Text>
            </View>
            <View style={styles.metricRow}>
              <Text style={styles.metricLabel}>Quạt bếp:</Text>
              <Text style={[styles.metricValue, hasFanData && fanData.on ? { color: '#0284c7' } : null]}>{fanText}</Text>
            </View>
          </View>
        );
      }

      case 'smart-door-lock': {
        const isLocked = Boolean(data.locked);
        const isOpen = Boolean(data.doorOpen);
        const isForced = hasData && Boolean(data.forcedOpen || data.alarm);

        return (
          <View style={styles.telemetryGrid}>
            {isForced && (
              <View style={styles.dangerPill}>
                <Text style={styles.dangerPillText}>🚨 PHÁT HIỆN CẠY CỬA</Text>
              </View>
            )}
            <View style={styles.metricRow}>
              <Text style={styles.metricLabel}>Chốt khóa:</Text>
              <Text style={[styles.metricValue, hasData ? { color: isLocked ? '#059669' : '#dc2626' } : null]}>
                {!hasData || data.locked == null ? '--' : isLocked ? 'Đã khóa an toàn' : 'Đang mở chốt'}
              </Text>
            </View>
            <View style={styles.metricRow}>
              <Text style={styles.metricLabel}>Cánh cửa:</Text>
              <Text style={styles.metricValue}>
                {!hasData || data.doorOpen == null ? '--' : isOpen ? 'Đang MỞ' : 'Đang ĐÓNG'}
              </Text>
            </View>
          </View>
        );
      }

      case 'smart-bin': {
        const hasFill = hasData && typeof data.fillPercent === 'number';
        const fill = hasFill ? data.fillPercent : 0;
        const isFull = hasData && (Number.isFinite(data.fillPercent) ? data.fillPercent >= 85 : (data.full === true || data.level === 'full'));

        return (
          <View style={styles.telemetryContainer}>
            <View style={styles.metricRow}>
              <Text style={styles.metricLabel}>Mức đầy rác:</Text>
              <Text style={[styles.metricValue, { color: isFull ? '#dc2626' : '#1f2937' }]}>
                {hasFill ? `${formatMeasurement(fill)}% ${isFull ? '(Đầy)' : ''}` : '--'}
              </Text>
            </View>
            <View style={styles.progressBarBg}>
              <View
                style={[
                  styles.progressBarFill,
                  {
                    width: hasFill ? `${Math.min(100, Math.max(0, fill))}%` : '0%',
                    backgroundColor: isFull ? '#ef4444' : fill > 60 ? '#f59e0b' : '#10b981'
                  }
                ]}
              />
            </View>
            <View style={styles.binDetails}>
              <Text style={styles.metricMini}>
                {!hasFill ? 'Mức: --' : isFull ? 'Đầy: cần đổ rác' : fill >= 50 ? 'Mức: vừa' : 'Mức: ít rác'}
              </Text>
              <Text style={styles.metricMini}>
                Khoảng cách: {hasData && data.distanceCm != null ? `${formatMeasurement(data.distanceCm)} cm` : '--'}
              </Text>
            </View>
          </View>
        );
      }

      case 'window-sensor': {
        const doorState = data.doorOpen ?? data.windowOpen;
        const hasDoorState = hasData && typeof doorState === 'boolean';
        const isOpen = Boolean(doorState);
        const isAlarm = hasData && Boolean(data.alarm);
        const servoText = !hasData
          ? '--'
          : data.locked === true || data.servo === 'close'
            ? 'Đã khóa'
            : data.locked === false || data.servo === 'open'
              ? 'Đang mở khóa'
              : '--';

        return (
          <View style={styles.telemetryGrid}>
            {isAlarm && (
              <View style={styles.dangerPill}>
                <Text style={styles.dangerPillText}>🚨 CẢNH BÁO CỬA SỔ</Text>
              </View>
            )}
            <View style={styles.metricRow}>
              <Text style={styles.metricLabel}>Cảm biến cửa (MC-38):</Text>
              <Text style={[styles.metricValue, hasDoorState ? { color: isOpen ? '#dc2626' : '#059669' } : null]}>
                {!hasDoorState ? '--' : isOpen ? 'Đang mở' : 'Đang đóng'}
              </Text>
            </View>
            <View style={styles.metricRow}>
              <Text style={styles.metricLabel}>Khóa servo:</Text>
              <Text style={styles.metricValue}>{servoText}</Text>
            </View>
          </View>
        );
      }

      case 'lights': {
        const rooms = hasData && Array.isArray(data.rooms) ? data.rooms : [];
        const lit = rooms.filter((r) => r.on);
        return (
          <View style={styles.telemetryContainer}>
            <View style={styles.metricRow}>
              <Text style={styles.metricLabel}>Đang sáng:</Text>
              <Text style={[styles.metricValue, { color: lit.length ? '#d97706' : '#1f2937' }]}>
                {rooms.length ? `${lit.length}/${rooms.length} khu vực` : '--'}
              </Text>
            </View>
            {lit.length > 0 && (
              <Text style={styles.metricMini} numberOfLines={1}>
                {lit.map((r) => r.name || r.id).join(', ')}
              </Text>
            )}
          </View>
        );
      }

      case 'fan': {
        const modeText = !hasData ? '--' : data.mode === 'on' ? 'Bật tay' : data.mode === 'off' ? 'Tắt tay' : 'Tự động';
        return (
          <View style={styles.telemetryContainer}>
            <View style={styles.metricRow}>
              <Text style={styles.metricLabel}>Quạt bếp:</Text>
              <Text style={[styles.metricValue, hasData && data.on ? { color: '#0284c7' } : null]}>
                {!hasData || data.on == null ? '--' : data.on ? 'Đang chạy' : 'Đang tắt'}
              </Text>
            </View>
            <View style={styles.metricRow}>
              <Text style={styles.metricLabel}>Chế độ:</Text>
              <Text style={styles.metricValue}>{modeText}</Text>
            </View>
          </View>
        );
      }

      case 'ai-nha':
      case 'smart-speaker': {
        const mergedData = hasData ? data : speakerData;
        const hasAiData = hasData || Boolean(speakerLive?.hasData && Object.keys(speakerData).length > 0);
        const stateText = { starting: 'Đang khởi động', listening: 'Đang nghe', speaking: 'Đang nói', speaker: 'Chế độ loa' }[mergedData.state];
        return (
          <View style={styles.telemetryContainer}>
            <View style={styles.metricRow}>
              <Text style={styles.metricLabel}>Nhận diện AI:</Text>
              <Text style={[styles.metricValue, { color: '#7c3aed' }]}>Trợ lí AI Jack</Text>
            </View>
            <View style={styles.metricRow}>
              <Text style={styles.metricLabel}>Trạng thái:</Text>
              <Text style={styles.metricValue}>{hasAiData ? (stateText || mergedData.state || '--') : '--'}</Text>
            </View>
          </View>
        );
      }

      default:
        return (
          <Text style={styles.defaultHint}>
            {isOnline ? 'Đang gửi dữ liệu bình thường' : hasData ? 'Đang hiển thị trạng thái lần cuối' : '--'}
          </Text>
        );
    }
  };

  return (
    <TouchableOpacity
      style={styles.card}
      activeOpacity={0.85}
      onPress={onPress}
    >
      {/* Header của thẻ */}
      <View style={styles.cardHeader}>
        <View style={styles.headerLeft}>
          <View style={[styles.iconWrapper, { backgroundColor: `${config.color}18` }]}>
            {config.iconFamily === 'Ionicons' ? (
              <Ionicons name={config.iconName} size={22} color={config.color} />
            ) : (
              <MaterialCommunityIcons name={config.iconName} size={22} color={config.color} />
            )}
          </View>
          <View style={styles.titleArea}>
            <Text style={styles.deviceName} numberOfLines={1}>
              {device.customName || config.name}
            </Text>
            <Text style={styles.deviceCode}>{device.code || device.id}</Text>
          </View>
        </View>

        <View style={styles.headerRight}>
          <View style={[styles.accessBadge, isOwner ? styles.ownerBadge : styles.viewerBadge]}>
            <Text style={[styles.accessText, isOwner ? styles.ownerText : styles.viewerText]}>
              {isOwner ? 'Chủ sở hữu' : 'Chỉ xem'}
            </Text>
          </View>
        </View>
      </View>

      {/* Nội dung telemetry */}
      <View style={styles.telemetrySection}>
        {renderTelemetry()}
      </View>

      {/* Footer */}
      <View style={styles.cardFooter}>
        <View style={styles.statusBadge}>
          <View style={[styles.dot, isOnline ? styles.onlineDot : styles.offlineDot]} />
          <Text style={styles.statusLabel}>
            {isOnline
              ? 'Trực tuyến'
              : hasAnyData
                ? 'Ngoại tuyến · Trạng thái cuối'
                : 'Ngoại tuyến · --'}
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={16} color="#9ca3af" />
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 16,
    marginBottom: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 3,
    borderWidth: 1,
    borderColor: '#f3f4f6'
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1
  },
  iconWrapper: {
    width: 44,
    height: 44,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12
  },
  titleArea: {
    flex: 1
  },
  deviceName: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1f2937'
  },
  deviceCode: {
    fontSize: 12,
    color: '#6b7280',
    marginTop: 2
  },
  headerRight: {
    alignItems: 'flex-end'
  },
  accessBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6
  },
  ownerBadge: {
    backgroundColor: '#ecfdf5'
  },
  viewerBadge: {
    backgroundColor: '#f3f4f6'
  },
  accessText: {
    fontSize: 11,
    fontWeight: '600'
  },
  ownerText: {
    color: '#059669'
  },
  viewerText: {
    color: '#4b5563'
  },
  telemetrySection: {
    backgroundColor: '#f9fafb',
    borderRadius: 10,
    padding: 12,
    marginVertical: 4
  },
  telemetryGrid: {
    gap: 6
  },
  telemetryContainer: {
    gap: 6
  },
  metricRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center'
  },
  metricLabel: {
    fontSize: 13,
    color: '#4b5563'
  },
  metricValue: {
    fontSize: 13,
    fontWeight: '600',
    color: '#111827'
  },
  telemetryItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4
  },
  gasBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6
  },
  gasBadgeText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '700'
  },
  plugControlRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center'
  },
  relayStatus: {
    fontSize: 14,
    fontWeight: '700',
    marginTop: 2
  },
  plugMetrics: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 6,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: '#e5e7eb'
  },
  overloadBox: {
    backgroundColor: '#fee2e2',
    padding: 8,
    borderRadius: 6,
    alignItems: 'center'
  },
  overloadText: {
    color: '#dc2626',
    fontWeight: '700',
    fontSize: 12,
    marginBottom: 6
  },
  resetBtn: {
    backgroundColor: '#dc2626',
    paddingVertical: 4,
    paddingHorizontal: 12,
    borderRadius: 6
  },
  resetBtnText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '600'
  },
  readOnlyHint: {
    fontSize: 12,
    color: '#9ca3af',
    fontStyle: 'italic'
  },
  progressBarBg: {
    height: 8,
    backgroundColor: '#e5e7eb',
    borderRadius: 4,
    overflow: 'hidden',
    marginVertical: 4
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 4
  },
  binDetails: {
    flexDirection: 'row',
    justifyContent: 'space-between'
  },
  metricMini: {
    fontSize: 11,
    color: '#6b7280'
  },
  dangerPill: {
    backgroundColor: '#fee2e2',
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 6,
    alignSelf: 'flex-start',
    marginBottom: 4
  },
  dangerPillText: {
    color: '#dc2626',
    fontSize: 11,
    fontWeight: '700'
  },
  defaultHint: {
    fontSize: 12,
    color: '#6b7280'
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#f9fafb'
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center'
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: 6
  },
  onlineDot: {
    backgroundColor: '#10b981'
  },
  offlineDot: {
    backgroundColor: '#d1d5db'
  },
  statusLabel: {
    fontSize: 11,
    color: '#6b7280'
  }
});
