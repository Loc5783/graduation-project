import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, TouchableOpacity, Alert, Linking, Platform, BackHandler } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { testConnectionApi } from '../api/authApi';
import {
  getSettingsApi,
  updateSettingsApi,
  updateProfileApi,
  getSessionsApi,
  revokeSessionApi,
  logoutAllApi,
  getAccountActivityApi
} from '../api/settingsApi';
import { previewPrivacyDataApi, exportPrivacyDataApi } from '../api/privacyApi';
import { generateAndShareA4Pdf, saveAndShareTextExport } from '../utils/privacyPdfReport';
import { sendSupportRequestApi } from '../api/supportApi';
import { sendTestPushApi, getPushStatusApi } from '../api/pushApi';
import {
  registerPushNotificationWithServer,
  unregisterPushOnLogout,
  getAppVersion
} from '../services/pushNotificationService';

import { SUPPORT_EMAIL, SECTION_TITLES } from './settings/settingsData';
import { settingsStyles as styles } from './settings/settingsStyles';
import SettingsMenuView from './settings/SettingsMenuView';
import AppearanceSection from './settings/AppearanceSection';
import PrivacyExportSection from './settings/PrivacyExportSection';
import HelpSupportSection from './settings/HelpSupportSection';
import AccountSection from './settings/AccountSection';
import SecuritySection from './settings/SecuritySection';
import NotificationsSection from './settings/NotificationsSection';

export default function SettingsScreen({ onBack }) {
  const { currentUser, serverUrl, serverDiscovery, logout, refreshMe } = useAuth();
  const {
    theme,
    updateTheme,
    language,
    updateLanguage,
    fontSize,
    updateFontSize,
    highContrast,
    updateHighContrast,
    reducedMotion,
    updateReducedMotion,
    colors,
    fontScale,
    isDark
  } = useTheme();

  const [section, setSection] = useState('menu');

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (section !== 'menu') {
        setSection('menu');
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [section]);
  const [isTestingUrl, setIsTestingUrl] = useState(false);
  const [remoteError, setRemoteError] = useState('');
  const [saveMessage, setSaveMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const [profileName, setProfileName] = useState(currentUser?.name || '');
  const [sessions, setSessions] = useState([]);
  const [activity, setActivity] = useState([]);

  const [selectedGroups, setSelectedGroups] = useState(['profile', 'devices', 'alerts']);
  const [retentionDays, setRetentionDays] = useState(30);
  const [exportDays, setExportDays] = useState(30);
  const [exportFormat, setExportFormat] = useState('csv');
  const [previewData, setPreviewData] = useState(null);
  const [isPreviewModalVisible, setIsPreviewModalVisible] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [isPreviewing, setIsPreviewing] = useState(false);

  const [expandedHelp, setExpandedHelp] = useState(null);
  const [supportName, setSupportName] = useState(currentUser?.name || '');
  const [supportTopic, setSupportTopic] = useState('bug');
  const [supportMessage, setSupportMessage] = useState('');
  const [includeDiagnostics, setIncludeDiagnostics] = useState(true);
  const [isSendingSupport, setIsSendingSupport] = useState(false);

  const [isSendingTestPush, setIsSendingTestPush] = useState(false);
  const [pushStatus, setPushStatus] = useState(null);
  const [isRegisteringPush, setIsRegisteringPush] = useState(false);
  const [notificationPreferences, setNotificationPreferences] = useState({
    push: true,
    email: false,
    inAppWeb: true,
    minSeverity: 'warning',
    quietHoursEnabled: false
  });

  useEffect(() => {
    let ignore = false;
    async function fetchSettings() {
      const result = await getSettingsApi();
      if (!ignore && result.success && result.data) {
        if (result.data.privacy?.retentionDays) {
          setRetentionDays(result.data.privacy.retentionDays);
        }
        if (result.data.notifications?.channels) {
          const { inAppWeb, email } = result.data.notifications.channels;
          setNotificationPreferences((prev) => ({
            ...prev,
            inAppWeb: typeof inAppWeb === 'boolean' ? inAppWeb : prev.inAppWeb,
            email: typeof email === 'boolean' ? email : prev.email
          }));
        }
      }
    }
    fetchSettings();
    return () => {
      ignore = true;
    };
  }, []);

  const openSection = async (next) => {
    setSection(next);
    setSaveMessage('');
    setRemoteError('');
    if (next === 'security') {
      const result = await getSessionsApi();
      if (result.success && Array.isArray(result.data?.sessions)) {
        setSessions(result.data.sessions);
      }
    }
    if (next === 'notifications') {
      const statusRes = await getPushStatusApi().catch(() => null);
      if (statusRes && statusRes.success) {
        setPushStatus(statusRes);
        setNotificationPreferences((prev) => ({
          ...prev,
          push: Boolean(statusRes.hasActivePush || statusRes.deviceCount > 0)
        }));
      }
    }
    if (next === 'account') {
      const result = await getAccountActivityApi();
      if (result.success && Array.isArray(result.data?.items)) {
        setActivity(result.data.items);
      }
    }
  };

  const handleSaveRetention = async (days) => {
    setRetentionDays(days);
    setBusy(true);
    const res = await updateSettingsApi('privacy', { retentionDays: days });
    setBusy(false);
    if (res.success) {
      setSaveMessage('Đã lưu thời gian lưu giữ ưu tiên');
    } else {
      setRemoteError(res.message || 'Lỗi lưu cài đặt lưu trữ.');
    }
  };

  const toggleGroupSelection = (id) => {
    setSelectedGroups((prev) =>
      prev.includes(id) ? prev.filter((g) => g !== id) : [...prev, id]
    );
  };

  const handlePreviewExport = async () => {
    if (selectedGroups.length === 0) {
      Alert.alert('Chưa chọn nhóm dữ liệu', 'Vui lòng chọn ít nhất một nhóm dữ liệu để xem trước.');
      return;
    }
    setIsPreviewing(true);
    setRemoteError('');
    try {
      const res = await previewPrivacyDataApi({
        groups: selectedGroups,
        days: exportDays
      });
      if (res.success && res.data) {
        setPreviewData(res.data);
        setIsPreviewModalVisible(true);
      } else {
        Alert.alert('Lỗi xem trước', res.message || 'Không thể tạo bản xem trước dữ liệu.');
      }
    } catch (err) {
      Alert.alert('Lỗi kết nối', err?.message || 'Không thể kết nối máy chủ để xem trước.');
    } finally {
      setIsPreviewing(false);
    }
  };

  const handleExportData = async () => {
    if (selectedGroups.length === 0) {
      Alert.alert('Chưa chọn nhóm dữ liệu', 'Vui lòng chọn ít nhất một nhóm dữ liệu để xuất.');
      return;
    }
    setIsExporting(true);
    try {
      const res = await exportPrivacyDataApi({
        groups: selectedGroups,
        days: exportDays,
        format: exportFormat
      });
      if (res.success && res.data) {
        if (exportFormat === 'pdf_data') {
          await generateAndShareA4Pdf(res.data);
          Alert.alert(
            'Đã tạo báo cáo PDF (A4)',
            'Tài liệu khổ A4 đã được tạo sạch sẽ (đã loại bỏ mật khẩu, token và cookie nhạy cảm).',
            [{ text: 'Đóng' }]
          );
        } else if (exportFormat === 'json') {
          await saveAndShareTextExport(
            JSON.stringify(res.data, null, 2),
            `privacy-export-${exportDays}d.json`,
            'application/json'
          );
        } else {
          const csvText = typeof res.data === 'string' ? res.data : (res.data?.message || '');
          await saveAndShareTextExport(csvText, `privacy-export-${exportDays}d.csv`, 'text/csv');
        }
      } else {
        Alert.alert('Xuất thất bại', res.message || 'Máy chủ từ chối yêu cầu xuất dữ liệu.');
      }
    } catch (err) {
      Alert.alert('Lỗi xuất file', err?.message || 'Không thể tạo hoặc lưu tệp trên máy.');
    } finally {
      setIsExporting(false);
    }
  };

  const handleSendSupport = async () => {
    if (!supportMessage.trim() || supportMessage.trim().length < 20) {
      Alert.alert('Nội dung quá ngắn', 'Nội dung phản ánh cần có ít nhất 20 ký tự để kỹ thuật viên có đủ thông tin hỗ trợ.');
      return;
    }

    setIsSendingSupport(true);
    const maskedUrl = serverUrl ? serverUrl.replace(/\d+\.\d+$/, 'x.x') : 'N/A';

    try {
      const res = await sendSupportRequestApi({
        topic: supportTopic,
        message: supportMessage.trim(),
        fullName: supportName.trim() || currentUser?.name || 'Người dùng',
        includeDiagnostics,
        diagnostics: includeDiagnostics ? {
          appVersion: getAppVersion(),
          platform: Platform.OS === 'android' ? 'Android' : Platform.OS,
          serverUrlMasked: maskedUrl,
          errorType: 'UserReported'
        } : null
      });

      if (res.success) {
        Alert.alert(
          'Đã gửi yêu cầu hỗ trợ',
          `Yêu cầu của bạn đã được chuyển tiếp tới đội ngũ kỹ thuật (${SUPPORT_EMAIL}).\n\nMã yêu cầu: ${res.data?.requestId}\n\nChúng tôi sẽ liên hệ phản hồi qua email ${currentUser?.email}.`,
          [{ text: 'OK', onPress: () => { setSupportMessage(''); setSection('menu'); } }]
        );
      } else if (res.code === 'EMAIL_NOT_CONFIGURED') {
        const mailtoUrl = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(`[Smart Home Privacy Support] [${supportTopic}] - ${res.data?.requestId || 'Yêu cầu'}`)}&body=${encodeURIComponent(res.data?.body || supportMessage.trim())}`;
        Alert.alert(
          'Hệ thống gửi thư chưa bật',
          `Máy chủ chưa cấu hình gửi email SMTP tự động. Bạn có thể mở ứng dụng Email trên máy để gửi trực tiếp tới ${SUPPORT_EMAIL}.`,
          [
            { text: 'Hủy', style: 'cancel' },
            {
              text: 'Mở ứng dụng Email',
              onPress: () => Linking.openURL(mailtoUrl).catch(() => {
                Alert.alert('Thông báo', `Vui lòng gửi email trực tiếp tới địa chỉ: ${SUPPORT_EMAIL}`);
              })
            }
          ]
        );
      } else {
        Alert.alert('Gửi thất bại', res.message || 'Không thể gửi yêu cầu hỗ trợ lúc này.');
      }
    } catch (err) {
      Alert.alert('Lỗi kết nối', err?.message || 'Không thể gửi yêu cầu đến máy chủ.');
    } finally {
      setIsSendingSupport(false);
    }
  };

  const handleTestPush = async () => {
    setIsSendingTestPush(true);
    try {
      const res = await sendTestPushApi();
      if (res.success && res.sentCount > 0) {
        Alert.alert(
          'Đã gửi thông báo đẩy',
          `Hệ thống đã gửi thông báo thử nghiệm tới ${res.sentCount} thiết bị của tài khoản.\nHãy kiểm tra thanh thông báo trạng thái trên điện thoại của bạn!`
        );
      } else {
        Alert.alert(
          'Chưa có thiết bị nhận',
          res.message || 'Chưa tìm thấy thiết bị nào đang kích hoạt nhận thông báo. Hãy bấm "Đăng ký thiết bị này" bên dưới.'
        );
      }
    } catch (err) {
      Alert.alert('Lỗi thử nghiệm', err?.message || 'Không thể gửi yêu cầu thử nghiệm tới máy chủ.');
    } finally {
      setIsSendingTestPush(false);
    }
  };

  const handleRegisterPush = async () => {
    setIsRegisteringPush(true);
    try {
      const res = await registerPushNotificationWithServer();
      if (res.success) {
        Alert.alert('Thành công', 'Thiết bị này đã được đăng ký nhận thông báo đẩy từ hệ thống Smart Home Privacy.');
        const statusRes = await getPushStatusApi().catch(() => null);
        if (statusRes && statusRes.success) setPushStatus(statusRes);
      } else {
        Alert.alert('Không thể đăng ký', res.message || res.reason || 'Vui lòng kiểm tra quyền thông báo trên Android.');
      }
    } catch (err) {
      Alert.alert('Lỗi đăng ký', err?.message || 'Không thể kết nối máy chủ.');
    } finally {
      setIsRegisteringPush(false);
    }
  };

  const handleTestConnection = async () => {
    setIsTestingUrl(true);
    try {
      const res = await testConnectionApi();
      if (res?.success === true || res?.status === 'UP' || res?.status === 200 || res?.code === 'SUCCESS') {
        Alert.alert('Kết nối thành công', 'App đã kết nối tốt tới máy chủ Backend.');
      } else {
        Alert.alert('Lỗi kết nối', 'Máy chủ phản hồi không mong muốn. Hãy kiểm tra backend hoặc kết nối USB/Wi-Fi.');
      }
    } catch {
      Alert.alert('Thất bại', 'Không thể kết nối máy chủ. Khi dùng cáp USB, hãy kiểm tra kết nối trực tiếp trên laptop.');
    } finally {
      setIsTestingUrl(false);
    }
  };

  // Đồng bộ công tắc kênh thông báo với máy chủ thật, thay vì chỉ đổi state cục bộ.
  // 'push' không phải một trường trong settings.notifications.channels ở backend —
  // nó phản ánh việc thiết bị này có đăng ký nhận Expo Push hay không, nên bật/tắt
  // sẽ gọi thẳng API đăng ký/hủy đăng ký push của thiết bị. 'email' và 'inAppWeb'
  // là 2 kênh thật trong PATCH /api/settings/notifications.
  const handleUpdateNotificationPreference = async (key, val) => {
    setNotificationPreferences((prev) => ({ ...prev, [key]: val }));

    if (key === 'push') {
      try {
        if (val) {
          const res = await registerPushNotificationWithServer();
          if (!res.success) {
            setNotificationPreferences((prev) => ({ ...prev, push: false }));
            Alert.alert(
              'Không thể bật thông báo đẩy',
              res.message || res.reason || 'Vui lòng kiểm tra quyền thông báo trên Android.'
            );
            return;
          }
        } else {
          await unregisterPushOnLogout();
        }
        const statusRes = await getPushStatusApi().catch(() => null);
        if (statusRes && statusRes.success) setPushStatus(statusRes);
      } catch (err) {
        setNotificationPreferences((prev) => ({ ...prev, push: !val }));
        Alert.alert('Lỗi kết nối', err?.message || 'Không thể cập nhật trạng thái thông báo đẩy.');
      }
      return;
    }

    const res = await updateSettingsApi('notifications', { channels: { [key]: val } });
    if (!res.success) {
      setNotificationPreferences((prev) => ({ ...prev, [key]: !val }));
      setRemoteError(res.message || 'Không lưu được cài đặt kênh thông báo.');
    }
  };

  const handleLogout = () => {
    Alert.alert('Đăng xuất', 'Bạn có chắc chắn muốn đăng xuất khỏi ứng dụng?', [
      { text: 'Hủy', style: 'cancel' },
      { text: 'Đăng xuất', style: 'destructive', onPress: async () => await logout() }
    ]);
  };

  const saveProfile = async () => {
    if (busy) return;
    setBusy(true);
    const result = await updateProfileApi(profileName.trim());
    if (result.success) {
      await refreshMe();
      setSaveMessage('Đã lưu họ tên');
      setRemoteError('');
    } else {
      setRemoteError(result.message || 'Không lưu được họ tên.');
    }
    setBusy(false);
  };

  const handleRevokeSession = async (sessionId) => {
    const res = await revokeSessionApi(sessionId);
    if (res.success) {
      const latest = await getSessionsApi();
      if (latest.success) setSessions(latest.data?.sessions || []);
    }
  };

  const handleLogoutAll = async () => {
    const res = await logoutAllApi();
    if (res.success) await logout();
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
        <TouchableOpacity
          style={styles.backBtn}
          onPress={section === 'menu' ? onBack : () => setSection('menu')}
          accessibilityLabel={section === 'menu' ? 'Quay lại màn hình trước' : 'Quay lại menu cài đặt'}
          accessibilityRole="button"
        >
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.text, fontSize: 18 * fontScale }]}>
          {SECTION_TITLES[section] || 'Cài đặt'}
        </Text>
        <View style={{ width: 36 }} />
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {remoteError ? <Text style={styles.errorBanner}>{remoteError}</Text> : null}
        {saveMessage ? <Text style={styles.savedBanner}>{saveMessage}</Text> : null}

        {section === 'menu' && (
          <SettingsMenuView
            colors={colors}
            fontScale={fontScale}
            serverDiscovery={serverDiscovery}
            isTestingUrl={isTestingUrl}
            onOpenSection={openSection}
            onTestConnection={handleTestConnection}
            onLogout={handleLogout}
          />
        )}

        {section === 'appearance' && (
          <AppearanceSection
            colors={colors}
            fontScale={fontScale}
            theme={theme}
            updateTheme={updateTheme}
            language={language}
            updateLanguage={updateLanguage}
            fontSize={fontSize}
            updateFontSize={updateFontSize}
            highContrast={highContrast}
            updateHighContrast={updateHighContrast}
            reducedMotion={reducedMotion}
            updateReducedMotion={updateReducedMotion}
          />
        )}

        {section === 'privacy' && (
          <PrivacyExportSection
            colors={colors}
            fontScale={fontScale}
            isDark={isDark}
            busy={busy}
            retentionDays={retentionDays}
            onSaveRetention={handleSaveRetention}
            selectedGroups={selectedGroups}
            onToggleGroup={toggleGroupSelection}
            exportDays={exportDays}
            onSelectExportDays={setExportDays}
            exportFormat={exportFormat}
            onSelectExportFormat={setExportFormat}
            isPreviewing={isPreviewing}
            onPreviewExport={handlePreviewExport}
            isExporting={isExporting}
            onExportData={handleExportData}
            previewData={previewData}
            isPreviewModalVisible={isPreviewModalVisible}
            onClosePreviewModal={() => setIsPreviewModalVisible(false)}
          />
        )}

        {section === 'help' && (
          <HelpSupportSection
            colors={colors}
            fontScale={fontScale}
            isDark={isDark}
            currentUser={currentUser}
            expandedHelp={expandedHelp}
            onToggleHelp={setExpandedHelp}
            supportName={supportName}
            onChangeSupportName={setSupportName}
            supportTopic={supportTopic}
            onSelectTopic={setSupportTopic}
            supportMessage={supportMessage}
            onChangeSupportMessage={setSupportMessage}
            includeDiagnostics={includeDiagnostics}
            onToggleDiagnostics={setIncludeDiagnostics}
            isSendingSupport={isSendingSupport}
            onSendSupport={handleSendSupport}
          />
        )}

        {section === 'account' && (
          <AccountSection
            colors={colors}
            fontScale={fontScale}
            isDark={isDark}
            currentUser={currentUser}
            profileName={profileName}
            onChangeProfileName={setProfileName}
            busy={busy}
            onSaveProfile={saveProfile}
            activity={activity}
          />
        )}

        {section === 'security' && (
          <SecuritySection
            colors={colors}
            fontScale={fontScale}
            sessions={sessions}
            onRevokeSession={handleRevokeSession}
            onLogoutAll={handleLogoutAll}
          />
        )}

        {section === 'notifications' && (
          <NotificationsSection
            colors={colors}
            fontScale={fontScale}
            isDark={isDark}
            pushStatus={pushStatus}
            isSendingTestPush={isSendingTestPush}
            onTestPush={handleTestPush}
            isRegisteringPush={isRegisteringPush}
            onRegisterPush={handleRegisterPush}
            notificationPreferences={notificationPreferences}
            onUpdatePreference={handleUpdateNotificationPreference}
          />
        )}
      </ScrollView>
    </View>
  );
}
