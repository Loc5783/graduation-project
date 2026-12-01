import IdleSession from '../shared/components/IdleSession.jsx';
import { AuthProvider } from '../context/AuthContext.jsx';
import { MyDevicesProvider } from '../context/MyDevicesContext.jsx';
import { LiveDeviceProvider } from '../context/LiveDeviceContext.jsx';
import { DeviceProvider } from '../context/DeviceContext.jsx';
import { LanguageProvider } from '../context/LanguageContext.jsx';
import { SettingsProvider } from '../context/SettingsContext.jsx';
import { NotificationProvider } from '../context/NotificationContext.jsx';

/**
 * Gom toàn bộ React Context Providers theo đúng thứ tự phụ thuộc.
 */
export default function AppProviders({ children }) {
  return (
    <LanguageProvider>
      <AuthProvider>
        <IdleSession />
        <MyDevicesProvider>
          <DeviceProvider>
            <SettingsProvider>
              <NotificationProvider>
                <LiveDeviceProvider>
                  {children}
                </LiveDeviceProvider>
              </NotificationProvider>
            </SettingsProvider>
          </DeviceProvider>
        </MyDevicesProvider>
      </AuthProvider>
    </LanguageProvider>
  );
}
