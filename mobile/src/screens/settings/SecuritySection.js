import React from 'react';
import { View, Text, TouchableOpacity, Alert } from 'react-native';
import { settingsStyles as styles } from './settingsStyles';

export default function SecuritySection({
  colors,
  fontScale,
  sessions,
  onRevokeSession,
  onLogoutAll
}) {
  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <Text style={[styles.cardTitle, { color: colors.text, fontSize: 16 * fontScale }]}>Phiên đăng nhập</Text>
      {sessions.map((session) => (
        <View key={session.id} style={[styles.sessionRow, { borderBottomColor: colors.border }]}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.switchTitle, { color: colors.text, fontSize: 14 * fontScale }]}>
              {session.deviceLabel || 'Thiết bị'} {session.isCurrent ? '(Máy này)' : ''}
            </Text>
            <Text style={[styles.switchDesc, { color: colors.textSecondary, fontSize: 12 * fontScale }]}>
              {session.browserLabel || 'Không rõ trình duyệt'} · {session.lastActiveAt ? new Date(session.lastActiveAt).toLocaleString('vi-VN') : ''}
            </Text>
          </View>
          {!session.isCurrent && (
            <TouchableOpacity
              onPress={() => Alert.alert('Đăng xuất phiên?', session.deviceLabel, [
                { text: 'Hủy', style: 'cancel' },
                {
                  text: 'Đăng xuất',
                  style: 'destructive',
                  onPress: () => onRevokeSession(session.id)
                }
              ])}
            >
              <Text style={{ color: '#ef4444', fontWeight: '700', fontSize: 13 * fontScale }}>Đăng xuất</Text>
            </TouchableOpacity>
          )}
        </View>
      ))}
      <TouchableOpacity
        style={[styles.dangerButton, { borderColor: '#ef4444', marginTop: 16 }]}
        onPress={() => Alert.alert('Đăng xuất mọi nơi?', 'Tất cả thiết bị sẽ phải đăng nhập lại.', [
          { text: 'Hủy', style: 'cancel' },
          { text: 'Đăng xuất mọi nơi', style: 'destructive', onPress: onLogoutAll }
        ])}
      >
        <Text style={{ color: '#ef4444', fontWeight: '700' }}>Đăng xuất mọi nơi</Text>
      </TouchableOpacity>
    </View>
  );
}
