import SecurityCode from './pages/SecurityCode.jsx';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { deviceRegistry } from './modules/registry.js';
import SmartBinModule from './modules/smart-bin/index.jsx';
import AppProviders from './app/AppProviders.jsx';
import { ProtectedRoute, PublicAuthRoute } from './shared/components/AuthRouteGuards.jsx';
import RouteErrorBoundary from './shared/components/RouteErrorBoundary.jsx';
import DeviceGuard from './shared/components/DeviceGuard.jsx';
import PrivacyOwnerRoute from './shared/components/PrivacyOwnerRoute.jsx';

import Layout from './shared/components/Layout.jsx';
import Login from './pages/Login.jsx';
import Register from './pages/Register.jsx';
import Overview from './pages/Overview.jsx';
import NotificationsPage from './pages/NotificationsPage.jsx';
import NotFound from './pages/NotFound.jsx';

import SettingsLayout from './pages/Settings/SettingsLayout.jsx';
import ActivityPage from './pages/ActivityPage.jsx';
import SettingsIndex from './pages/Settings/SettingsIndex.jsx';
import AppearanceSettings from './pages/Settings/AppearanceSettings.jsx';
import AccountSettings from './pages/Settings/AccountSettings.jsx';
import SecuritySettings from './pages/Settings/SecuritySettings.jsx';
import NotificationSettings from './pages/Settings/NotificationSettings.jsx';
import PrivacySettings from './pages/Settings/PrivacySettings.jsx';
import HelpSettings from './pages/Settings/HelpSettings.jsx';
import AdminSettings from './pages/Settings/AdminSettings.jsx';

export default function App() {
  return (
    <BrowserRouter>
      <AppProviders>
        <RouteErrorBoundary>
          <Routes>
            <Route path="/verify-login" element={<SecurityCode />} />
            <Route path="/forgot-password" element={<SecurityCode />} />
            {/* Tuyến công khai (Auth) */}
            <Route
              path="/login"
              element={
                <PublicAuthRoute>
                  <Login />
                </PublicAuthRoute>
              }
            />
            <Route
              path="/register"
              element={
                <PublicAuthRoute>
                  <Register />
                </PublicAuthRoute>
              }
            />

            {/* Tuyến có bảo vệ đăng nhập */}
            <Route
              path="/"
              element={
                <ProtectedRoute>
                  <Layout />
                </ProtectedRoute>
              }
            >
              <Route index element={<Navigate to="/overview" replace />} />
              <Route path="overview" element={<Overview />} />
              <Route
                path="devices/smart-bin"
                element={
                  <DeviceGuard deviceId="smart-bin">
                    <SmartBinModule />
                  </DeviceGuard>
                }
              />
              <Route path="notifications" element={<NotificationsPage />} />
              <Route path="activity" element={<ActivityPage />} />

              {/* Tự động nạp đủ route thiết bị từ registry được bảo vệ qua DeviceGuard */}
              {deviceRegistry.map((item) => (
                <Route
                  key={item.id}
                  path={`devices/${item.id}`}
                  element={
                    <DeviceGuard deviceId={item.id}>
                      <item.Component />
                    </DeviceGuard>
                  }
                />
              ))}

              {/* Phân hệ Cài đặt hệ thống */}
              <Route path="settings" element={<SettingsLayout />}>
                <Route index element={<SettingsIndex />} />
                <Route path="appearance" element={<AppearanceSettings />} />
                <Route path="account" element={<AccountSettings />} />
                <Route path="security" element={<SecuritySettings />} />
                <Route path="notifications" element={<NotificationSettings />} />
                <Route path="privacy" element={<PrivacyOwnerRoute><PrivacySettings /></PrivacyOwnerRoute>} />
                <Route path="admin" element={<AdminSettings />} />
                <Route path="help" element={<HelpSettings />} />
              </Route>
            </Route>

            {/* Tuyến 404 cho các đường dẫn không tồn tại */}
            <Route path="*" element={<NotFound />} />
          </Routes>
        </RouteErrorBoundary>
      </AppProviders>
    </BrowserRouter>
  );
}
