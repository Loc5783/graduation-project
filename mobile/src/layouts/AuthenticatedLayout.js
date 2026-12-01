import React from 'react';
import { View, StyleSheet } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import BottomTabBar from '../components/BottomTabBar';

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
  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <StatusBar style={isDark ? 'light' : 'dark'} />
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
