import React, { useState, useEffect, useRef, useCallback } from 'react';
import { View, Text, StyleSheet, ActivityIndicator, BackHandler, Platform, ToastAndroid } from 'react-native';
import { useAuth } from '../context/AuthContext';
import { useAlerts } from '../context/AlertContext';
import { useTheme } from '../context/ThemeContext';
import {
  setupNotificationListeners,
  getInitialNotificationResponseAsync
} from '../services/pushNotificationService';
import { useNotificationCoordinator } from '../hooks/useNotificationCoordinator';
import { normalizeNotificationTarget, resolveAuthTransitionState } from './navigationState';
import AuthenticatedLayout from '../layouts/AuthenticatedLayout';
import CriticalAlertOverlay from '../components/CriticalAlertOverlay';

import LoginScreen from '../screens/LoginScreen';
import RegisterScreen from '../screens/RegisterScreen';
import DashboardScreen from '../screens/DashboardScreen';
import AlertsScreen from '../screens/AlertsScreen';
import NotificationsScreen from '../screens/NotificationsScreen';
import DeviceDetailScreen from '../screens/DeviceDetailScreen';
import SettingsScreen from '../screens/SettingsScreen';

export default function AppNavigator() {
  const { isAuthenticated, isLoading, currentUserId } = useAuth();
  const { criticalCount, unreadNotificationsCount } = useAlerts();
  const { colors, isDark, fontScale } = useTheme();

  const [currentScreen, setCurrentScreen] = useState('dashboard');
  const [selectedDevice, setSelectedDevice] = useState(null);
  const [verificationEmail, setVerificationEmail] = useState('');

  const prevAuthRef = useRef(isAuthenticated);
  const prevUserIdRef = useRef(currentUserId);
  const lastBackPressRef = useRef(0);

  const navigateFromNotification = useCallback((targetScreen, data = {}) => {
    setSelectedDevice(null);
    setCurrentScreen(normalizeNotificationTarget(targetScreen, data));
  }, []);

  useNotificationCoordinator({
    isAuthenticated,
    userId: currentUserId,
    onNavigate: navigateFromNotification,
    setupListeners: setupNotificationListeners,
    getInitialResponse: getInitialNotificationResponseAsync
  });

  useEffect(() => {
    const transition = resolveAuthTransitionState({
      prevAuthenticated: prevAuthRef.current,
      nextAuthenticated: isAuthenticated,
      prevUserId: prevUserIdRef.current,
      nextUserId: currentUserId
    });
    prevAuthRef.current = isAuthenticated;
    prevUserIdRef.current = currentUserId;

    if (transition.shouldReset) {
      setCurrentScreen(transition.nextScreen);
      setSelectedDevice(transition.nextSelectedDevice);
      setVerificationEmail(transition.nextVerificationEmail);
    }
  }, [isAuthenticated, currentUserId]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!isAuthenticated) {
        if (currentScreen === 'register') {
          setVerificationEmail('');
          setCurrentScreen('dashboard');
          return true;
        }
      } else {
        if (currentScreen === 'device-detail') {
          setSelectedDevice(null);
          setCurrentScreen('dashboard');
          return true;
        }
        if (currentScreen !== 'dashboard') {
          setCurrentScreen('dashboard');
          return true;
        }
      }

      const now = Date.now();
      if (now - lastBackPressRef.current < 2000) {
        return false;
      }
      lastBackPressRef.current = now;
      if (Platform.OS === 'android') {
        ToastAndroid.show('Nhấn lần nữa để thoát ứng dụng', ToastAndroid.SHORT);
      }
      return true;
    });

    return () => sub.remove();
  }, [isAuthenticated, currentScreen]);

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#0f766e" />
        <Text style={styles.loadingText}>Đang khởi động SmartHome Privacy...</Text>
      </View>
    );
  }

  if (!isAuthenticated) {
    if (currentScreen === 'register') {
      return (
        <RegisterScreen
          initialVerificationEmail={verificationEmail}
          onNavigateLogin={() => {
            setVerificationEmail('');
            setCurrentScreen('dashboard');
          }}
        />
      );
    }
    return (
      <LoginScreen
        onNavigateRegister={(email = '') => {
          setVerificationEmail(typeof email === 'string' ? email : '');
          setCurrentScreen('register');
        }}
      />
    );
  }

  if (currentScreen === 'device-detail' && selectedDevice) {
    return (
      <DeviceDetailScreen
        device={selectedDevice}
        onBack={() => {
          setSelectedDevice(null);
          setCurrentScreen('dashboard');
        }}
      />
    );
  }

  const renderActiveScreen = () => {
    switch (currentScreen) {
      case 'alerts':
        return <AlertsScreen onBack={() => setCurrentScreen('dashboard')} />;
      case 'notifications':
        return <NotificationsScreen onBack={() => setCurrentScreen('dashboard')} />;
      case 'settings':
        return <SettingsScreen onBack={() => setCurrentScreen('dashboard')} />;
      case 'dashboard':
      default:
        return (
          <DashboardScreen
            onSelectDevice={(dev) => {
              setSelectedDevice(dev);
              setCurrentScreen('device-detail');
            }}
            onOpenNotifications={() => setCurrentScreen('notifications')}
            onOpenAlerts={() => setCurrentScreen('alerts')}
          />
        );
    }
  };

  return (
    <>
      <AuthenticatedLayout
        currentScreen={currentScreen}
        onSelectScreen={setCurrentScreen}
        criticalCount={criticalCount}
        unreadNotificationsCount={unreadNotificationsCount}
        colors={colors}
        isDark={isDark}
        fontScale={fontScale}
      >
        {renderActiveScreen()}
      </AuthenticatedLayout>
      <CriticalAlertOverlay onOpenAlerts={() => setCurrentScreen('alerts')} />
    </>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f8fafc'
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: '#64748b'
  }
});
