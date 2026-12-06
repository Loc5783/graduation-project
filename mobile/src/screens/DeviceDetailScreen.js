import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Alert,
  Platform,
  StatusBar as RNStatusBar
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { useDevices } from '../context/DevicesContext';
import { getDeviceHistoryApi } from '../api/devicesApi';
import { getEnvironmentStatus } from '../utils/environmentStatus';
import { telemetryEntries, historySummary } from '../utils/telemetryDisplay';
import HomeControlPanel, { CONTROLLABLE_DEVICES } from '../components/HomeControlPanel';

const DEVICE_NAMES = {
  'smart-bin': 'Thùng rác thông minh',
  'smart-door-lock': 'Khóa cửa thông minh',
  'environment-sensor': 'Bếp thông minh',
  'window-sensor': 'Cửa sổ thông minh',
  'smart-speaker': 'Trợ lí AI Jack',
  'ai-nha': 'Trợ lí AI Jack',
  lights: 'Đèn 5 khu vực',
  fan: 'Bếp thông minh'
};

export default function DeviceDetailScreen({ device, onBack }) {
  const { liveData, updateDeviceName, unclaimDevice } = useDevices();

  const isOwner = device.access === 'owner';
  const live = liveData[device.id];
  const isOnline = Boolean(live?.brokerConnected && live?.fresh);
  const data = live?.data || {};
  const hasData = Boolean(live?.hasData && Object.keys(data).length > 0);
  const displayName = device.customName || DEVICE_NAMES[device.id] || device.code || device.id;
  const environmentStatus = device.id === 'environment-sensor'
    ? (hasData ? getEnvironmentStatus({ ...live, fresh: true, brokerConnected: true }) : { code: 'UNKNOWN', text: '--', color: '#64748b' })
    : null;

  const [customName, setCustomName] = useState(device.customName || '');
  const [isUpdatingName, setIsUpdatingName] = useState(false);
  const [isUnclaiming, setIsUnclaiming] = useState(false);

  const [historyItems, setHistoryItems] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [showRawJson, setShowRawJson] = useState(false);

  useEffect(() => {
    let ignore = false;
    async function fetchHistory() {
      try {
        const res = await getDeviceHistoryApi(device.id, 20);
        if (!ignore && res.success && Array.isArray(res.data?.items)) {
          setHistoryItems(res.data.items);
        }
      } catch (err) {
        console.warn('Lỗi tải lịch sử:', err);
      } finally {
        if (!ignore) setLoadingHistory(false);
      }
    }
    fetchHistory();
    return () => { ignore = true; };
  }, [device.id]);

  const handleSaveName = async () => {
    if (!isOwner) return;
    setIsUpdatingName(true);
    try {
      const res = await updateDeviceName(device.id, customName.trim());
      if (res.success) {
        Alert.alert('Thành công', 'Đã lưu tên gợi nhớ mới cho thiết bị.');
      } else {
        Alert.alert('Lỗi', res.message || 'Không thể đổi tên.');
      }
    } finally {
      setIsUpdatingName(false);
    }
  };

  const handleUnclaim = () => {
    if (!isOwner) return;

    Alert.alert(
      '⚠️ Vùng nguy hiểm: Gỡ thiết bị',
      'Bạn có chắc chắn muốn gỡ thiết bị này khỏi tài khoản?\n\nLưu ý: Mã ghép nối in trên tem thiết bị vẫn giữ nguyên giá trị vật lý và bất kỳ ai biết mã đều có thể ghép nối lại.',
      [
        { text: 'Hủy bỏ', style: 'cancel' },
        {
          text: 'Gỡ thiết bị',
          style: 'destructive',
          onPress: async () => {
            setIsUnclaiming(true);
            try {
              const res = await unclaimDevice(device.id);
              if (res.success) {
                Alert.alert('Đã gỡ thiết bị', 'Thiết bị đã được xóa khỏi danh sách sở hữu của bạn.', [
                  { text: 'OK', onPress: onBack }
                ]);
              } else {
                Alert.alert('Lỗi', res.message || 'Không thể gỡ thiết bị.');
              }
            } finally {
              setIsUnclaiming(false);
            }
          }
        }
      ]
    );
  };

  return (
    <View style={styles.container}>
      <StatusBar style="dark" />
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={onBack}>
          <Ionicons name="arrow-back" size={24} color="#1e293b" />
        </TouchableOpacity>
        <Text style={styles.headerTitle} numberOfLines={1}>
          {displayName}
        </Text>
        <View style={{ width: 36 }} />
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {/* Thẻ Tổng quan thiết bị */}
        <View style={styles.card}>
          <View style={styles.deviceHeroRow}>
            <View style={styles.heroBadge}>
              <Ionicons name="hardware-chip-outline" size={32} color="#0f766e" />
            </View>
            <View style={styles.heroText}>
              <Text style={styles.heroName}>{displayName}</Text>
              <Text style={styles.heroCode}>Mã phần cứng: {device.code || device.id}</Text>
            </View>
            <View style={[styles.accessPill, isOwner ? styles.ownerPill : styles.viewerPill]}>
              <Text style={[styles.accessPillText, isOwner ? styles.ownerPillText : styles.viewerPillText]}>
                {isOwner ? 'Chủ sở hữu' : 'Chỉ xem'}
              </Text>
            </View>
          </View>
        </View>

        {/* Đổi tên gợi nhớ (Chỉ Chủ sở hữu) */}
        {isOwner && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Tên gợi nhớ của bạn</Text>
            <View style={styles.nameInputRow}>
              <TextInput
                style={styles.nameInput}
                placeholder="VD: Thùng rác ban công"
                value={customName}
                onChangeText={setCustomName}
                maxLength={50}
              />
              <TouchableOpacity
                style={styles.saveNameBtn}
                onPress={handleSaveName}
                disabled={isUpdatingName}
              >
                {isUpdatingName ? (
                  <ActivityIndicator size="small" color="#ffffff" />
                ) : (
                  <Text style={styles.saveNameBtnText}>Lưu</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* Điều khiển đèn / quạt / AI Nhà */}
        {CONTROLLABLE_DEVICES.includes(device.id) && <HomeControlPanel device={device} />}

        {/* Bảng Dữ liệu viễn trắc tức thời */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>
            {!isOnline && hasData ? 'Trạng thái lần cuối (Ngoại tuyến)' : 'Dữ liệu viễn trắc trực tiếp'}
          </Text>
          {environmentStatus && (
            <View style={[styles.environmentStatusBox, { borderColor: environmentStatus.color }]}>
              <Text style={[styles.environmentStatusLabel, { color: environmentStatus.color }]}>
                Trạng thái khí gas: {environmentStatus.text}
              </Text>
              <Text style={styles.environmentStatusNote}>
                gasRaw là giá trị ADC thô của cảm biến, không phải nồng độ ppm đã hiệu chuẩn.
              </Text>
            </View>
          )}
          <View style={styles.telemetryTable}>
            {telemetryEntries(data).map(({ key, label, value }) => (
              <View key={key} style={styles.tableRow}>
                <Text style={styles.tableKey}>{label}</Text>
                <Text style={styles.tableVal}>{value}</Text>
              </View>
            ))}
            {Object.keys(data).length === 0 && (
              <Text style={styles.emptyHint}>-- (Chưa có dữ liệu từ thiết bị)</Text>
            )}
          </View>
        </View>

        {/* Lịch sử quan sát */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Nhật ký quan sát gần đây</Text>
          {loadingHistory ? (
            <ActivityIndicator size="small" color="#0f766e" style={{ padding: 16 }} />
          ) : historyItems.length === 0 ? (
            <Text style={styles.emptyHint}>Không có lịch sử quan sát trong lần sở hữu này.</Text>
          ) : (
            <>
              {historyItems.slice(0, 10).map((item, idx) => (
                <View key={idx} style={styles.historyRow}>
                  <View style={styles.historyMetaRow}>
                    <Ionicons name="time-outline" size={14} color="#64748b" style={{ marginRight: 4 }} />
                    <Text style={styles.historyTime}>
                      {new Date(item.observedAt).toLocaleTimeString('vi-VN')} · {new Date(item.observedAt).toLocaleDateString('vi-VN')}
                    </Text>
                  </View>
                  <Text style={styles.historyData} numberOfLines={3}>
                    {historySummary(item.data)}
                  </Text>
                </View>
              ))}

              <TouchableOpacity
                style={styles.toggleJsonBtn}
                onPress={() => setShowRawJson(prev => !prev)}
                accessibilityRole="button"
                accessibilityLabel="Bật tắt hiển thị chi tiết kỹ thuật JSON"
              >
                <Ionicons name={showRawJson ? "chevron-up" : "code-slash-outline"} size={16} color="#0f766e" />
                <Text style={styles.toggleJsonBtnText}>
                  {showRawJson ? 'Thu gọn chi tiết kỹ thuật' : 'Xem chi tiết kỹ thuật (JSON thô)'}
                </Text>
              </TouchableOpacity>

              {showRawJson && (
                <View style={styles.rawJsonBox}>
                  <Text style={styles.rawJsonText}>
                    {JSON.stringify(historyItems.slice(0, 5).map(h => ({ time: h.observedAt, data: h.data })), null, 2)}
                  </Text>
                </View>
              )}
            </>
          )}
        </View>

        {/* Vùng Nguy Hiểm: Gỡ thiết bị (Chỉ Chủ sở hữu) */}
        {isOwner && (
          <View style={[styles.card, styles.dangerCard]}>
            <Text style={styles.dangerTitle}>Vùng nguy hiểm</Text>
            <Text style={styles.dangerDesc}>
              Gỡ thiết bị khỏi tài khoản của bạn. Mọi tài khoản được chia sẻ sẽ mất quyền xem ngay lập tức.
            </Text>
            <TouchableOpacity
              style={styles.unclaimBtn}
              onPress={handleUnclaim}
              disabled={isUnclaiming}
            >
              {isUnclaiming ? (
                <ActivityIndicator color="#dc2626" />
              ) : (
                <Text style={styles.unclaimBtnText}>Gỡ thiết bị khỏi tài khoản</Text>
              )}
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8fafc'
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: (Platform.OS === 'android' ? (RNStatusBar.currentHeight || 24) : 0) + 12,
    paddingBottom: 14,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9'
  },
  backBtn: {
    padding: 6
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0f172a',
    flex: 1,
    textAlign: 'center'
  },
  content: {
    padding: 16,
    paddingBottom: 40
  },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0'
  },
  deviceHeroRow: {
    flexDirection: 'row',
    alignItems: 'center'
  },
  heroBadge: {
    width: 52,
    height: 52,
    borderRadius: 14,
    backgroundColor: '#f0fdfa',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12
  },
  heroText: {
    flex: 1
  },
  heroName: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0f172a'
  },
  heroCode: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 2
  },
  accessPill: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6
  },
  ownerPill: {
    backgroundColor: '#ecfdf5'
  },
  viewerPill: {
    backgroundColor: '#f1f5f9'
  },
  accessPillText: {
    fontSize: 11,
    fontWeight: '700'
  },
  ownerPillText: {
    color: '#059669'
  },
  viewerPillText: {
    color: '#64748b'
  },
  cardTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1e293b',
    marginBottom: 12
  },
  environmentStatusBox: {
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
    marginBottom: 12
  },
  environmentStatusLabel: {
    fontWeight: '700',
    fontSize: 14
  },
  environmentStatusNote: {
    color: '#475569',
    marginTop: 5,
    fontSize: 12
  },
  nameInputRow: {
    flexDirection: 'row',
    gap: 8
  },
  nameInput: {
    flex: 1,
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    paddingHorizontal: 12,
    height: 44,
    fontSize: 14,
    color: '#0f172a'
  },
  saveNameBtn: {
    backgroundColor: '#0f766e',
    paddingHorizontal: 16,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center'
  },
  saveNameBtnText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '700'
  },
  telemetryTable: {
    backgroundColor: '#f8fafc',
    borderRadius: 10,
    padding: 12
  },
  tableRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9'
  },
  tableKey: {
    fontSize: 13,
    color: '#475569',
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace'
  },
  tableVal: {
    fontSize: 13,
    fontWeight: '600',
    color: '#0f172a'
  },
  historyRow: {
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9'
  },
  historyMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 3
  },
  historyTime: {
    fontSize: 11,
    color: '#64748b',
    fontWeight: '600'
  },
  historyData: {
    fontSize: 12,
    color: '#334155',
    lineHeight: 17
  },
  toggleJsonBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    marginTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
    gap: 6
  },
  toggleJsonBtnText: {
    color: '#0f766e',
    fontSize: 12,
    fontWeight: '700'
  },
  rawJsonBox: {
    backgroundColor: '#0f172a',
    borderRadius: 8,
    padding: 10,
    marginTop: 6
  },
  rawJsonText: {
    color: '#38bdf8',
    fontSize: 10,
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
    lineHeight: 14
  },
  emptyHint: {
    fontSize: 12,
    color: '#94a3b8',
    textAlign: 'center',
    padding: 10
  },
  dangerCard: {
    borderColor: '#fca5a5',
    backgroundColor: '#fff1f2'
  },
  dangerTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#b91c1c',
    marginBottom: 4
  },
  dangerDesc: {
    fontSize: 12,
    color: '#7f1d1d',
    lineHeight: 16,
    marginBottom: 14
  },
  unclaimBtn: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#dc2626',
    borderRadius: 10,
    height: 42,
    justifyContent: 'center',
    alignItems: 'center'
  },
  unclaimBtnText: {
    color: '#dc2626',
    fontSize: 13,
    fontWeight: '700'
  }
});
