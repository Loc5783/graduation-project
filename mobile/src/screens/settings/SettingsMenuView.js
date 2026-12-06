import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SETTINGS_MENU_ITEMS } from './settingsData';
import { settingsStyles as styles } from './settingsStyles';

export default function SettingsMenuView({
  colors,
  fontScale,
  onOpenSection,
  onLogout
}) {
  return (
    <>
      <View style={[styles.menuCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        {SETTINGS_MENU_ITEMS.map(([key, icon, label, sub]) => (
          <TouchableOpacity
            key={key}
            style={[styles.menuRow, { borderBottomColor: colors.border }]}
            onPress={() => onOpenSection(key)}
            accessibilityLabel={`Mở phần ${label}`}
            accessibilityRole="button"
          >
            <View style={[styles.menuIconCircle, { backgroundColor: colors.primaryLight }]}>
              <Ionicons name={icon} size={22} color={colors.primary} />
            </View>
            <View style={styles.menuTextGroup}>
              <Text style={[styles.menuText, { color: colors.text, fontSize: 15 * fontScale }]}>
                {label}
              </Text>
              <Text style={[styles.menuSubText, { color: colors.textSecondary, fontSize: 12 * fontScale }]}>
                {sub}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
          </TouchableOpacity>
        ))}
      </View>

      <TouchableOpacity
        style={[styles.logoutBtn, { borderColor: '#ef4444' }]}
        onPress={onLogout}
        accessibilityLabel="Đăng xuất khỏi tài khoản"
        accessibilityRole="button"
      >
        <Ionicons name="log-out-outline" size={20} color="#ef4444" />
        <Text style={[styles.logoutBtnText, { fontSize: 14 * fontScale }]}>Đăng xuất khỏi ứng dụng</Text>
      </TouchableOpacity>
    </>
  );
}
