import React from 'react';
import { View, Text, TouchableOpacity, TextInput } from 'react-native';
import { settingsStyles as styles } from './settingsStyles';

export default function AccountSection({
  colors,
  fontScale,
  isDark,
  currentUser,
  profileName,
  onChangeProfileName,
  busy,
  onSaveProfile,
  activity
}) {
  return (
    <>
      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Text style={[styles.cardTitle, { color: colors.text, fontSize: 16 * fontScale }]}>Hồ sơ cá nhân</Text>
        <Text style={[styles.fieldLabel, { color: colors.text, fontSize: 13 * fontScale }]}>Họ và tên</Text>
        <TextInput
          style={[styles.input, { backgroundColor: isDark ? '#334155' : '#f8fafc', color: colors.text, borderColor: colors.border }]}
          value={profileName}
          onChangeText={onChangeProfileName}
          maxLength={80}
        />
        <Text style={[styles.fieldDesc, { color: colors.textSecondary, fontSize: 12 * fontScale, marginTop: 8 }]}>
          Email: {currentUser?.email} (chỉ đọc)
        </Text>
        <Text style={[styles.fieldDesc, { color: colors.textSecondary, fontSize: 12 * fontScale }]}>
          Vai trò: {currentUser?.role === 'admin' ? 'Quản trị viên' : 'Thành viên'}
        </Text>
        <TouchableOpacity
          style={[styles.submitSupportBtn, { backgroundColor: colors.primary, marginTop: 14 }]}
          onPress={onSaveProfile}
          disabled={busy}
        >
          <Text style={styles.submitSupportText}>Lưu thay đổi</Text>
        </TouchableOpacity>
      </View>

      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Text style={[styles.cardTitle, { color: colors.text, fontSize: 16 * fontScale }]}>Nhật ký hoạt động gần đây</Text>
        {activity.length ? (
          activity.map((item, index) => (
            <Text key={item.id || index} style={[styles.activityLine, { color: colors.text, fontSize: 12 * fontScale }]}>
              • {item.action} — {item.createdAt ? new Date(item.createdAt).toLocaleString('vi-VN') : ''}
            </Text>
          ))
        ) : (
          <Text style={{ color: colors.textSecondary, fontSize: 13 * fontScale }}>Chưa có hoạt động được ghi nhận.</Text>
        )}
      </View>
    </>
  );
}
