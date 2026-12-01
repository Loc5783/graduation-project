import React from 'react';
import { View, Text, TouchableOpacity, Switch, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { settingsStyles as styles } from './settingsStyles';

export default function NotificationsSection({
  colors,
  fontScale,
  isDark,
  pushStatus,
  isSendingTestPush,
  onTestPush,
  isRegisteringPush,
  onRegisterPush,
  notificationPreferences,
  onUpdatePreference
}) {
  const hasPush = Boolean(pushStatus?.hasActivePush || pushStatus?.deviceCount > 0);

  return (
    <>
      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Ionicons name="notifications" size={20} color={colors.primary} style={{ marginRight: 8 }} />
            <Text style={[styles.cardTitle, { color: colors.text, fontSize: 16 * fontScale, marginBottom: 0 }]}>
              Thông báo đẩy Android (Push)
            </Text>
          </View>
          <View style={[styles.badge, { backgroundColor: hasPush ? '#dcfce7' : '#f1f5f9' }]}>
            <Text style={[styles.badgeText, { color: hasPush ? '#15803d' : '#64748b' }]}>
              {hasPush ? `Đã kích hoạt (${pushStatus.deviceCount} thiết bị)` : 'Chưa kích hoạt'}
            </Text>
          </View>
        </View>

        <Text style={[styles.cardDesc, { color: colors.textSecondary, fontSize: 13 * fontScale, marginBottom: 14 }]}>
          Khi phát sinh sự cố khẩn cấp (Khí gas rò rỉ, đột nhập cạy cửa, cảm biến mất kết nối), hệ thống sẽ gửi thông báo đẩy trực tiếp lên thanh trạng thái điện thoại, ngay cả khi ứng dụng đang chạy nền hoặc đã bị vuốt tắt.
        </Text>

        <View style={{ flexDirection: 'row', gap: 10, marginTop: 4 }}>
          <TouchableOpacity
            style={[styles.actionBtn, { flex: 1, backgroundColor: colors.primary }]}
            onPress={onTestPush}
            disabled={isSendingTestPush}
            accessibilityLabel="Gửi thông báo đẩy thử nghiệm"
            accessibilityRole="button"
          >
            {isSendingTestPush ? (
              <ActivityIndicator size="small" color="#ffffff" />
            ) : (
              <>
                <Ionicons name="paper-plane-outline" size={16} color="#ffffff" style={{ marginRight: 6 }} />
                <Text style={styles.actionBtnText}>Thử nghiệm (Test Push)</Text>
              </>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.actionBtn, { flex: 1, backgroundColor: isDark ? '#334155' : '#0284c7' }]}
            onPress={onRegisterPush}
            disabled={isRegisteringPush}
            accessibilityLabel="Đăng ký hoặc làm mới thiết bị này"
            accessibilityRole="button"
          >
            {isRegisteringPush ? (
              <ActivityIndicator size="small" color="#ffffff" />
            ) : (
              <>
                <Ionicons name="refresh-outline" size={16} color="#ffffff" style={{ marginRight: 6 }} />
                <Text style={styles.actionBtnText}>Làm mới thiết bị</Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      </View>

      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Text style={[styles.cardTitle, { color: colors.text, fontSize: 16 * fontScale }]}>
          Kênh nhận thông báo
        </Text>
        <Text style={[styles.cardDesc, { color: colors.textSecondary, fontSize: 13 * fontScale }]}>
          Đồng bộ trực tiếp với máy chủ hệ thống thời gian thực.
        </Text>

        <View style={[styles.switchRow, { borderBottomColor: colors.border }]}>
          <View style={{ flex: 1, paddingRight: 12 }}>
            <Text style={[styles.switchTitle, { color: colors.text, fontSize: 14 * fontScale }]}>
              Thông báo đẩy trên điện thoại (Push)
            </Text>
            <Text style={[styles.switchDesc, { color: colors.textSecondary, fontSize: 12 * fontScale }]}>
              Hiển thị trên màn hình khóa và thanh trạng thái Android
            </Text>
          </View>
          <Switch
            value={notificationPreferences.push}
            onValueChange={(val) => onUpdatePreference('push', val)}
            trackColor={{ false: '#94a3b8', true: colors.primary }}
            accessibilityLabel="Bật tắt kênh push"
          />
        </View>

        <View style={[styles.switchRow, { borderBottomColor: colors.border }]}>
          <View style={{ flex: 1, paddingRight: 12 }}>
            <Text style={[styles.switchTitle, { color: colors.text, fontSize: 14 * fontScale }]}>
              Email cảnh báo khẩn cấp
            </Text>
            <Text style={[styles.switchDesc, { color: colors.textSecondary, fontSize: 12 * fontScale }]}>
              Gửi thư điện tử tới email tài khoản khi có sự cố nghiêm trọng
            </Text>
          </View>
          <Switch
            value={notificationPreferences.email}
            onValueChange={(val) => onUpdatePreference('email', val)}
            trackColor={{ false: '#94a3b8', true: colors.primary }}
            accessibilityLabel="Bật tắt kênh email"
          />
        </View>

        <View style={[styles.switchRow, { borderBottomWidth: 0 }]}>
          <View style={{ flex: 1, paddingRight: 12 }}>
            <Text style={[styles.switchTitle, { color: colors.text, fontSize: 14 * fontScale }]}>
              Thông báo trong ứng dụng
            </Text>
            <Text style={[styles.switchDesc, { color: colors.textSecondary, fontSize: 12 * fontScale }]}>
              Lưu vào hộp thư chuông thông báo trên giao diện
            </Text>
          </View>
          <Switch
            value={notificationPreferences.inAppWeb}
            onValueChange={(val) => onUpdatePreference('inAppWeb', val)}
            trackColor={{ false: '#94a3b8', true: colors.primary }}
            accessibilityLabel="Bật tắt kênh trong ứng dụng"
          />
        </View>
      </View>

      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Text style={[styles.cardTitle, { color: colors.text, fontSize: 16 * fontScale }]}>
          Giờ yên lặng & Ngoại lệ an toàn
        </Text>
        <Text style={[styles.cardDesc, { color: colors.textSecondary, fontSize: 13 * fontScale }]}>
          Giữ yên lặng trong giờ nghỉ ngơi (22:00 - 07:00).
        </Text>

        <View style={[styles.alertTipCard, { backgroundColor: isDark ? '#1e293b' : '#f0fdf4', borderColor: '#22c55e' }]}>
          <Ionicons name="shield-checkmark" size={18} color="#22c55e" style={{ marginRight: 8 }} />
          <Text style={{ flex: 1, color: isDark ? '#e2e8f0' : '#15803d', fontSize: 12 * fontScale, lineHeight: 18 }}>
            <Text style={{ fontWeight: '700' }}>Nguyên tắc an toàn tuyệt đối:</Text> Các cảnh báo khẩn cấp như Rò rỉ khí gas và Báo động cạy cửa luôn vượt qua giờ yên lặng để phát âm thanh cảnh báo, đảm bảo an toàn tính mạng cho gia đình.
          </Text>
        </View>
      </View>
    </>
  );
}
