import React, { useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Switch,
  Platform,
  StatusBar,
  Alert
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAlerts } from '../context/AlertContext';
import { useDevices } from '../context/DevicesContext';
import { useTheme } from '../context/ThemeContext';
import { deriveSafetySummary, evaluateMonitoredAreas } from '../utils/safetySummary';

export default function AlertsScreen({ onBack }) {
  const {
    activeAlerts,
    isLiveConnected,
    isVibrationEnabled,
    setIsVibrationEnabled,
    dismissAlert,
    triggerTestAlarm,
    refreshAlerts
  } = useAlerts();

  const { devices, liveData, reloadAll } = useDevices();
  const { colors, fontScale, isDark } = useTheme();

  // Đánh giá trạng thái an toàn tổng thể (Single Source of Truth)
  const safetySummary = useMemo(() => {
    return deriveSafetySummary({
      hubConnected: isLiveConnected,
      loading: false,
      requestError: null,
      devices,
      activeAlerts,
      liveData
    });
  }, [isLiveConnected, devices, activeAlerts, liveData]);

  // Đánh giá từng khu vực thực tế của người dùng
  const monitoredAreas = useMemo(() => {
    return evaluateMonitoredAreas({
      devices,
      liveData,
      hubConnected: isLiveConnected
    });
  }, [devices, liveData, isLiveConnected]);

  const testVibration = () => {
    if (!isVibrationEnabled) {
      Alert.alert('Rung đang tắt', 'Hãy bật công tắc "Rung báo động khẩn cấp" ở trên để thử nghiệm.');
      return;
    }
    triggerTestAlarm();
  };

  const handleReconnect = async () => {
    await Promise.all([refreshAlerts(), reloadAll()]);
  };

  // Chọn style và icon cho banner lớn trên cùng
  const bannerConfig = useMemo(() => {
    switch (safetySummary.status) {
      case 'danger':
        return {
          bg: '#dc2626',
          icon: 'flame',
          iconColor: '#ffffff',
          showReconnect: false
        };
      case 'warning':
        return {
          bg: '#d97706',
          icon: 'warning',
          iconColor: '#ffffff',
          showReconnect: false
        };
      case 'offline':
        return {
          bg: isDark ? '#334155' : '#475569',
          icon: 'cloud-offline-outline',
          iconColor: '#f59e0b',
          showReconnect: true
        };
      case 'unknown':
        return {
          bg: isDark ? '#334155' : '#64748b',
          icon: 'help-circle-outline',
          iconColor: '#f1f5f9',
          showReconnect: !isLiveConnected
        };
      case 'safe':
      default:
        return {
          bg: '#059669',
          icon: 'shield-checkmark',
          iconColor: '#ffffff',
          showReconnect: false
        };
    }
  }, [safetySummary.status, isDark, isLiveConnected]);

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View style={[styles.header, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
        <TouchableOpacity
          style={styles.backBtn}
          onPress={onBack}
          accessibilityLabel="Quay lại trang chính"
          accessibilityRole="button"
        >
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <View style={styles.headerTitleGroup}>
          <Text style={[styles.headerTitle, { color: colors.text, fontSize: 18 * fontScale }]}>
            Trung tâm Cảnh báo
          </Text>
          <Text style={[styles.headerSubtitle, { color: isLiveConnected ? '#10b981' : '#f59e0b', fontSize: 12 * fontScale }]}>
            {isLiveConnected ? 'Kết nối trực tiếp · Giám sát 24/7' : 'Đang ngắt kết nối với Hub'}
          </Text>
        </View>
        <TouchableOpacity
          style={styles.refreshBtn}
          onPress={handleReconnect}
          accessibilityLabel="Làm mới trạng thái an ninh"
          accessibilityRole="button"
        >
          <Ionicons name="refresh" size={20} color={colors.primary} />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {/* Banner Tổng Quan An Toàn / Nguy Hiểm */}
        <View style={[styles.statusBanner, { backgroundColor: bannerConfig.bg }]}>
          <View style={styles.bannerHeaderRow}>
            <Ionicons
              name={bannerConfig.icon}
              size={36}
              color={bannerConfig.iconColor}
              style={styles.bannerIcon}
            />
            <View style={styles.bannerTextGroup}>
              <Text style={[styles.bannerHeadline, { fontSize: 17 * fontScale }]}>
                {safetySummary.title}
              </Text>
              <Text style={[styles.bannerSub, { fontSize: 13 * fontScale }]}>
                {safetySummary.description}
              </Text>
              {safetySummary.lastTelemetryAt && (
                <Text style={styles.bannerTimeNote}>
                  Dữ liệu nhận gần nhất: {safetySummary.lastTelemetryAt}
                </Text>
              )}
            </View>
          </View>

          {bannerConfig.showReconnect && (
            <TouchableOpacity
              style={styles.bannerReconnectBtn}
              onPress={handleReconnect}
              activeOpacity={0.8}
              accessibilityLabel="Thử kết nối lại với Hub"
              accessibilityRole="button"
            >
              <Ionicons name="refresh-circle" size={20} color="#0f766e" />
              <Text style={styles.bannerReconnectText}>Thử kết nối lại với Hub</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Danh sách Sự cố Đang Kích Hoạt */}
        <Text style={[styles.sectionTitle, { color: colors.text, fontSize: 15 * fontScale }]}>
          Sự cố đang kích hoạt ({activeAlerts.length})
        </Text>

        {activeAlerts.length === 0 ? (
          <View style={[styles.noAlertsCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Ionicons
              name={safetySummary.status === 'safe' ? 'checkmark-done-circle' : 'information-circle-outline'}
              size={44}
              color={safetySummary.status === 'safe' ? '#10b981' : '#64748b'}
            />
            <Text style={[styles.noAlertsTitle, { color: colors.text, fontSize: 16 * fontScale }]}>
              {safetySummary.status === 'safe'
                ? 'Không có sự cố nào'
                : safetySummary.status === 'offline'
                ? 'Không thể ghi nhận cảnh báo mới'
                : 'Chưa có sự cố được kích hoạt'}
            </Text>
            <Text style={[styles.noAlertsDesc, { color: colors.textSecondary, fontSize: 13 * fontScale }]}>
              {safetySummary.status === 'offline'
                ? 'Hub đang ngoại tuyến nên hệ thống không thể nhận thêm dữ liệu cảnh báo tức thời từ các cảm biến.'
                : 'Ngôi nhà đang được giám sát. Mọi cảnh báo rò rỉ gas, cạy cửa hay quá tải điện sẽ xuất hiện ngay tại đây.'}
            </Text>
          </View>
        ) : (
          activeAlerts.map((alert) => (
            <View
              key={alert.id}
              style={[
                styles.alertCard,
                { backgroundColor: colors.surface, borderColor: alert.severity === 'CRITICAL' ? '#dc2626' : '#f59e0b' }
              ]}
            >
              <View style={styles.alertCardTop}>
                <View style={[styles.alertBadge, { backgroundColor: alert.severity === 'CRITICAL' ? '#dc2626' : '#d97706' }]}>
                  <Text style={styles.alertBadgeText}>
                    {alert.severity === 'CRITICAL' ? 'KHẨN CẤP' : 'CẢNH BÁO'}
                  </Text>
                </View>
                <TouchableOpacity
                  style={styles.dismissBtn}
                  onPress={() => dismissAlert(alert.id)}
                  accessibilityLabel="Đánh dấu đã xử lý"
                  accessibilityRole="button"
                >
                  <Text style={styles.dismissBtnText}>Đã xử lý</Text>
                </TouchableOpacity>
              </View>

              <Text style={[styles.alertItemTitle, { color: colors.text, fontSize: 15 * fontScale }]}>
                {alert.title}
              </Text>
              <Text style={[styles.alertItemMessage, { color: colors.textSecondary, fontSize: 13 * fontScale }]}>
                {alert.message}
              </Text>

              {/* Hướng dẫn an toàn nhanh theo từng loại sự cố */}
              {alert.type === 'gas' && (
                <View style={styles.safetyGuidanceBox}>
                  <Ionicons name="shield-alert" size={16} color="#dc2626" />
                  <Text style={styles.safetyGuidanceText}>
                    Khẩn cấp: Rời khỏi khu vực, không bật tắt công tắc điện, mở thoáng cửa nếu an toàn và gọi cứu hộ 114.
                  </Text>
                </View>
              )}
              {alert.type === 'security' && (
                <View style={styles.safetyGuidanceBox}>
                  <Ionicons name="shield-alert" size={16} color="#dc2626" />
                  <Text style={styles.safetyGuidanceText}>
                    Cảnh giác: Kiểm tra camera hoặc vị trí cửa từ nơi an toàn. Khóa chốt an toàn và thông báo cho người thân.
                  </Text>
                </View>
              )}
            </View>
          ))
        )}

        {/* Bảng Giám Sát Từng Khu Vực An Ninh (Được lọc chính xác theo thiết bị thật) */}
        <Text style={[styles.sectionTitle, { color: colors.text, fontSize: 15 * fontScale }]}>
          Trạng thái an toàn từng khu vực ({monitoredAreas.length})
        </Text>

        <View style={[styles.radarCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          {monitoredAreas.length === 0 ? (
            <View style={{ padding: 16, alignItems: 'center' }}>
              <Text style={{ color: colors.textSecondary, fontSize: 13 * fontScale }}>
                Chưa có thiết bị an ninh nào được ghép nối với tài khoản.
              </Text>
            </View>
          ) : (
            monitoredAreas.map((area, index) => (
              <View
                key={area.key}
                style={[
                  styles.radarRow,
                  { borderBottomColor: colors.border },
                  index === monitoredAreas.length - 1 && { borderBottomWidth: 0 }
                ]}
              >
                <View style={styles.radarLeft}>
                  <Ionicons
                    name={area.icon}
                    size={22}
                    color={area.statusColor}
                  />
                  <Text style={[styles.radarName, { color: colors.text, fontSize: 14 * fontScale }]}>
                    {area.name}
                  </Text>
                </View>

                <View style={[styles.radarPill, { backgroundColor: area.statusColor + '20', borderColor: area.statusColor }]}>
                  <Text style={[styles.radarPillText, { color: area.statusColor, fontSize: 12 * fontScale }]}>
                    {area.statusText}
                  </Text>
                </View>
              </View>
            ))
          )}
        </View>

        {/* Cài đặt Báo động & Rung Trực Tiếp */}
        <Text style={[styles.sectionTitle, { color: colors.text, fontSize: 15 * fontScale }]}>
          Tùy chỉnh cảnh báo di động
        </Text>
        <View style={[styles.settingsCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={styles.settingRow}>
            <View style={styles.settingTextGroup}>
              <Text style={[styles.settingTitle, { color: colors.text, fontSize: 14 * fontScale }]}>
                Rung báo động khẩn cấp
              </Text>
              <Text style={[styles.settingDesc, { color: colors.textSecondary, fontSize: 12 * fontScale }]}>
                Tự động kích hoạt nhịp rung mạnh khi phát hiện rò rỉ gas nguy hiểm hoặc cạy cửa.
              </Text>
            </View>
            <Switch
              value={isVibrationEnabled}
              onValueChange={setIsVibrationEnabled}
              trackColor={{ false: '#cbd5e1', true: '#0f766e' }}
              thumbColor="#ffffff"
              accessibilityLabel="Bật hoặc tắt rung báo động khẩn cấp"
            />
          </View>

          <TouchableOpacity
            style={[styles.testVibeBtn, { borderColor: colors.border, backgroundColor: isDark ? '#334155' : '#f1f5f9' }]}
            onPress={testVibration}
            activeOpacity={0.7}
            accessibilityLabel="Thử nghiệm nhịp rung khẩn cấp trên điện thoại"
            accessibilityRole="button"
          >
            <Ionicons name="phone-portrait-outline" size={18} color={colors.text} />
            <Text style={[styles.testVibeText, { color: colors.text, fontSize: 13 * fontScale }]}>
              Thử nghiệm nhịp rung cảnh báo
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: (Platform.OS === 'android' ? (StatusBar.currentHeight || 24) : 0) + 12,
    paddingBottom: 14,
    borderBottomWidth: 1
  },
  backBtn: {
    padding: 6,
    marginRight: 8
  },
  headerTitleGroup: {
    flex: 1
  },
  headerTitle: {
    fontWeight: '700'
  },
  headerSubtitle: {
    fontWeight: '500',
    marginTop: 2
  },
  refreshBtn: {
    padding: 8
  },
  content: {
    padding: 16,
    paddingBottom: 36
  },
  statusBanner: {
    borderRadius: 16,
    padding: 16,
    marginBottom: 20
  },
  bannerHeaderRow: {
    flexDirection: 'row',
    alignItems: 'flex-start'
  },
  bannerIcon: {
    marginRight: 14,
    marginTop: 2
  },
  bannerTextGroup: {
    flex: 1
  },
  bannerHeadline: {
    fontWeight: '800',
    color: '#ffffff',
    marginBottom: 4
  },
  bannerSub: {
    color: '#f8fafc',
    lineHeight: 18
  },
  bannerTimeNote: {
    color: '#cbd5e1',
    fontSize: 11,
    marginTop: 6,
    fontStyle: 'italic'
  },
  bannerReconnectBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 16,
    marginTop: 14,
    gap: 8
  },
  bannerReconnectText: {
    color: '#0f766e',
    fontWeight: '700',
    fontSize: 13
  },
  sectionTitle: {
    fontWeight: '700',
    marginBottom: 10,
    marginTop: 4
  },
  noAlertsCard: {
    borderRadius: 14,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    marginBottom: 20
  },
  noAlertsTitle: {
    fontWeight: '700',
    marginTop: 10,
    marginBottom: 4
  },
  noAlertsDesc: {
    textAlign: 'center',
    lineHeight: 18
  },
  alertCard: {
    borderRadius: 14,
    padding: 14,
    borderWidth: 1.5,
    marginBottom: 12
  },
  alertCardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8
  },
  alertBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6
  },
  alertBadgeText: {
    color: '#ffffff',
    fontWeight: '800',
    fontSize: 11
  },
  dismissBtn: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
    backgroundColor: '#e2e8f0'
  },
  dismissBtnText: {
    color: '#475569',
    fontSize: 12,
    fontWeight: '600'
  },
  alertItemTitle: {
    fontWeight: '700',
    marginBottom: 4
  },
  alertItemMessage: {
    lineHeight: 18
  },
  safetyGuidanceBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#fee2e2',
    padding: 10,
    borderRadius: 8,
    marginTop: 10,
    gap: 8
  },
  safetyGuidanceText: {
    flex: 1,
    fontSize: 12,
    color: '#991b1b',
    lineHeight: 16,
    fontWeight: '500'
  },
  radarCard: {
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 20,
    overflow: 'hidden'
  },
  radarRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderBottomWidth: 1
  },
  radarLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12
  },
  radarName: {
    fontWeight: '600'
  },
  radarPill: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 20,
    borderWidth: 1
  },
  radarPillText: {
    fontWeight: '700'
  },
  settingsCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 16
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between'
  },
  settingTextGroup: {
    flex: 1,
    marginRight: 16
  },
  settingTitle: {
    fontWeight: '700',
    marginBottom: 4
  },
  settingDesc: {
    lineHeight: 16
  },
  testVibeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 10,
    marginTop: 14,
    borderWidth: 1,
    gap: 8
  },
  testVibeText: {
    fontWeight: '600'
  }
});
