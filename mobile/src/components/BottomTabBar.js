import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, SafeAreaView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

export default function BottomTabBar({
  currentScreen,
  onSelectScreen,
  criticalCount,
  unreadNotificationsCount,
  colors,
  fontScale
}) {
  return (
    <SafeAreaView style={[styles.bottomNavSafeArea, { backgroundColor: colors.surface }]}>
      <View style={[styles.bottomNav, { backgroundColor: colors.surface, borderTopColor: colors.border }]}>
        <TouchableOpacity
          style={styles.navItem}
          onPress={() => onSelectScreen('dashboard')}
          activeOpacity={0.7}
          accessibilityLabel="Tab Thiết bị"
          accessibilityRole="tab"
        >
          <Ionicons
            name={currentScreen === 'dashboard' ? 'grid' : 'grid-outline'}
            size={22}
            color={currentScreen === 'dashboard' ? colors.primary : colors.textSecondary}
          />
          <Text
            style={[
              styles.navLabel,
              { color: currentScreen === 'dashboard' ? colors.primary : colors.textSecondary, fontSize: 11 * fontScale },
              currentScreen === 'dashboard' && styles.activeNavLabel
            ]}
          >
            Thiết bị
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.navItem}
          onPress={() => onSelectScreen('alerts')}
          activeOpacity={0.7}
          accessibilityLabel="Tab Cảnh báo"
          accessibilityRole="tab"
        >
          <View style={styles.iconWithBadge}>
            <Ionicons
              name={currentScreen === 'alerts' ? 'flame' : 'flame-outline'}
              size={24}
              color={criticalCount > 0 ? '#ef4444' : currentScreen === 'alerts' ? colors.primary : colors.textSecondary}
            />
            {criticalCount > 0 && (
              <View style={styles.alertDotBadge}>
                <Text style={styles.dotBadgeText}>{criticalCount}</Text>
              </View>
            )}
          </View>
          <Text
            style={[
              styles.navLabel,
              { color: currentScreen === 'alerts' ? colors.primary : colors.textSecondary, fontSize: 11 * fontScale },
              currentScreen === 'alerts' && styles.activeNavLabel,
              criticalCount > 0 && { color: '#ef4444', fontWeight: '800' }
            ]}
          >
            Cảnh báo
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.navItem}
          onPress={() => onSelectScreen('notifications')}
          activeOpacity={0.7}
          accessibilityLabel="Tab Thông báo"
          accessibilityRole="tab"
        >
          <View style={styles.iconWithBadge}>
            <Ionicons
              name={currentScreen === 'notifications' ? 'notifications' : 'notifications-outline'}
              size={23}
              color={currentScreen === 'notifications' ? colors.primary : colors.textSecondary}
            />
            {unreadNotificationsCount > 0 && (
              <View style={styles.unreadDotBadge}>
                <Text style={styles.dotBadgeText}>
                  {unreadNotificationsCount > 9 ? '9+' : unreadNotificationsCount}
                </Text>
              </View>
            )}
          </View>
          <Text
            style={[
              styles.navLabel,
              { color: currentScreen === 'notifications' ? colors.primary : colors.textSecondary, fontSize: 11 * fontScale },
              currentScreen === 'notifications' && styles.activeNavLabel
            ]}
          >
            Thông báo
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.navItem}
          onPress={() => onSelectScreen('settings')}
          activeOpacity={0.7}
          accessibilityLabel="Tab Cài đặt"
          accessibilityRole="tab"
        >
          <Ionicons
            name={currentScreen === 'settings' ? 'settings' : 'settings-outline'}
            size={22}
            color={currentScreen === 'settings' ? colors.primary : colors.textSecondary}
          />
          <Text
            style={[
              styles.navLabel,
              { color: currentScreen === 'settings' ? colors.primary : colors.textSecondary, fontSize: 11 * fontScale },
              currentScreen === 'settings' && styles.activeNavLabel
            ]}
          >
            Cài đặt
          </Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  bottomNavSafeArea: {
    backgroundColor: '#ffffff',
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9'
  },
  bottomNav: {
    flexDirection: 'row',
    height: 58,
    alignItems: 'center',
    justifyContent: 'space-around',
    backgroundColor: '#ffffff'
  },
  navItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4
  },
  iconWithBadge: {
    position: 'relative'
  },
  alertDotBadge: {
    position: 'absolute',
    top: -3,
    right: -8,
    backgroundColor: '#ef4444',
    borderRadius: 8,
    minWidth: 16,
    height: 16,
    paddingHorizontal: 3,
    justifyContent: 'center',
    alignItems: 'center'
  },
  unreadDotBadge: {
    position: 'absolute',
    top: -3,
    right: -8,
    backgroundColor: '#0f766e',
    borderRadius: 8,
    minWidth: 16,
    height: 16,
    paddingHorizontal: 3,
    justifyContent: 'center',
    alignItems: 'center'
  },
  dotBadgeText: {
    color: '#ffffff',
    fontSize: 9,
    fontWeight: '800'
  },
  navLabel: {
    fontSize: 11,
    color: '#64748b',
    fontWeight: '500',
    marginTop: 2
  },
  activeNavLabel: {
    color: '#0f766e',
    fontWeight: '700'
  }
});
