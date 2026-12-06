import React from 'react';
import { View, StyleSheet } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import BottomTabBar from '../components/BottomTabBar';
import { useAuth } from '../context/AuthContext';

export default function AuthenticatedLayout({
  children,
  currentScreen,
  onSelectScreen,
  criticalCount,
  unreadNotificationsCount,
  colors,
  isDark,
  fontScale
}) {
  const { markActivity } = useAuth();
  const usesLightHeader = currentScreen === 'dashboard' || currentScreen === 'notifications';
  return (
    // Mỗi lần chạm màn hình được tính là đang dùng app (đã giới hạn 1 lần/phút trong AuthContext).
    <View style={[styles.container, { backgroundColor: colors.background }]} onTouchStart={markActivity}>
      <StatusBar style={usesLightHeader || !isDark ? 'dark' : 'light'} />
      <View style={styles.screenArea}>
        {children}
      </View>
      <BottomTabBar
        currentScreen={currentScreen}
        onSelectScreen={onSelectScreen}
        criticalCount={criticalCount}
        unreadNotificationsCount={unreadNotificationsCount}
        colors={colors}
        fontScale={fontScale}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#ffffff'
  },
  screenArea: {
    flex: 1
  }
});
