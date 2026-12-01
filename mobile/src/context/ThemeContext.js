import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import { useColorScheme } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getSettingsApi, updateSettingsApi } from '../api/settingsApi';
import { useAuth } from './AuthContext';

const ThemeContext = createContext(null);

const STORAGE_KEYS = {
  theme: 'shp_theme',
  language: 'shp_language',
  fontSize: 'shp_font_size',
  highContrast: 'shp_high_contrast',
  reducedMotion: 'shp_reduced_motion'
};

const FONT_SCALES = {
  small: 0.9,
  medium: 1.0,
  large: 1.15
};

export function ThemeProvider({ children }) {
  const systemScheme = useColorScheme();
  const { isAuthenticated } = useAuth();

  const [theme, setThemeState] = useState('system'); // 'light' | 'dark' | 'system'
  const [language, setLanguageState] = useState('vi'); // 'vi' | 'en'
  const [fontSize, setFontSizeState] = useState('medium'); // 'small' | 'medium' | 'large'
  const [highContrast, setHighContrastState] = useState(false);
  const [reducedMotion, setReducedMotionState] = useState(false);
  const [syncError, setSyncError] = useState(null);
  const [isSyncing, setIsSyncing] = useState(false);

  // 1. Nạp cấu hình từ AsyncStorage ngay khi mở app
  useEffect(() => {
    async function loadCachedPreferences() {
      try {
        const [savedTheme, savedLang, savedFont, savedContrast, savedMotion] = await Promise.all([
          AsyncStorage.getItem(STORAGE_KEYS.theme),
          AsyncStorage.getItem(STORAGE_KEYS.language),
          AsyncStorage.getItem(STORAGE_KEYS.fontSize),
          AsyncStorage.getItem(STORAGE_KEYS.highContrast),
          AsyncStorage.getItem(STORAGE_KEYS.reducedMotion)
        ]);

        if (savedTheme && ['light', 'dark', 'system'].includes(savedTheme)) {
          setThemeState(savedTheme);
        }
        if (savedLang && ['vi', 'en'].includes(savedLang)) {
          setLanguageState(savedLang);
        }
        if (savedFont && ['small', 'medium', 'large'].includes(savedFont)) {
          setFontSizeState(savedFont);
        }
        if (savedContrast !== null) {
          setHighContrastState(savedContrast === 'true');
        }
        if (savedMotion !== null) {
          setReducedMotionState(savedMotion === 'true');
        }
      } catch (err) {
        console.warn('Lỗi đọc cấu hình theme từ AsyncStorage:', err);
      }
    }
    loadCachedPreferences();
  }, []);

  // 2. Đồng bộ cài đặt từ backend nếu người dùng đã đăng nhập
  useEffect(() => {
    if (!isAuthenticated) return;
    let isCancelled = false;

    async function syncFromBackend() {
      try {
        const res = await getSettingsApi();
        if (!isCancelled && res.success && res.data?.appearance) {
          const app = res.data.appearance;
          if (app.theme && ['light', 'dark', 'system'].includes(app.theme)) {
            setThemeState(app.theme);
            AsyncStorage.setItem(STORAGE_KEYS.theme, app.theme).catch(() => {});
          }
          if (app.language && ['vi', 'en'].includes(app.language)) {
            setLanguageState(app.language);
            AsyncStorage.setItem(STORAGE_KEYS.language, app.language).catch(() => {});
          }
          if (app.fontSize && ['small', 'medium', 'large'].includes(app.fontSize)) {
            setFontSizeState(app.fontSize);
            AsyncStorage.setItem(STORAGE_KEYS.fontSize, app.fontSize).catch(() => {});
          }
          if (typeof app.highContrast === 'boolean') {
            setHighContrastState(app.highContrast);
            AsyncStorage.setItem(STORAGE_KEYS.highContrast, String(app.highContrast)).catch(() => {});
          }
          if (typeof app.reducedMotion === 'boolean') {
            setReducedMotionState(app.reducedMotion);
            AsyncStorage.setItem(STORAGE_KEYS.reducedMotion, String(app.reducedMotion)).catch(() => {});
          }
        }
      } catch {
        // Giữ nguyên thiết lập cache nếu offline
      }
    }

    syncFromBackend();
    return () => { isCancelled = true; };
  }, [isAuthenticated]);

  // Hàm hỗ trợ lưu cục bộ và đẩy lên backend an toàn
  const persistAndSync = useCallback(async (key, value, backendPatch) => {
    setSyncError(null);
    try {
      await AsyncStorage.setItem(key, typeof value === 'boolean' ? String(value) : value);
    } catch (err) {
      console.warn('Lỗi lưu AsyncStorage:', err);
    }

    if (isAuthenticated && backendPatch) {
      setIsSyncing(true);
      try {
        const res = await updateSettingsApi('appearance', backendPatch);
        if (!res.success) {
          setSyncError(res.message || 'Không đồng bộ được với máy chủ.');
        }
      } catch (err) {
        setSyncError(err?.message || 'Lỗi mạng khi lưu cài đặt.');
      } finally {
        setIsSyncing(false);
      }
    }
  }, [isAuthenticated]);

  const updateTheme = useCallback((nextTheme) => {
    if (!['light', 'dark', 'system'].includes(nextTheme)) return;
    setThemeState(nextTheme);
    persistAndSync(STORAGE_KEYS.theme, nextTheme, { theme: nextTheme });
  }, [persistAndSync]);

  const updateLanguage = useCallback((nextLang) => {
    if (!['vi', 'en'].includes(nextLang)) return;
    setLanguageState(nextLang);
    persistAndSync(STORAGE_KEYS.language, nextLang, { language: nextLang });
  }, [persistAndSync]);

  const updateFontSize = useCallback((nextSize) => {
    if (!['small', 'medium', 'large'].includes(nextSize)) return;
    setFontSizeState(nextSize);
    persistAndSync(STORAGE_KEYS.fontSize, nextSize, { fontSize: nextSize });
  }, [persistAndSync]);

  const updateHighContrast = useCallback((nextVal) => {
    const boolVal = Boolean(nextVal);
    setHighContrastState(boolVal);
    persistAndSync(STORAGE_KEYS.highContrast, boolVal, { highContrast: boolVal });
  }, [persistAndSync]);

  const updateReducedMotion = useCallback((nextVal) => {
    const boolVal = Boolean(nextVal);
    setReducedMotionState(boolVal);
    persistAndSync(STORAGE_KEYS.reducedMotion, boolVal, { reducedMotion: boolVal });
  }, [persistAndSync]);

  // Tính toán trạng thái Dark mode
  const isDark = useMemo(() => {
    if (theme === 'dark') return true;
    if (theme === 'light') return false;
    return systemScheme === 'dark';
  }, [theme, systemScheme]);

  const fontScale = FONT_SCALES[fontSize] || 1.0;

  // Hệ thống màu sắc đáp ứng theme & high contrast
  const colors = useMemo(() => ({
    background: isDark ? '#0f172a' : '#f8fafc',
    surface: isDark ? '#1e293b' : '#ffffff',
    card: isDark ? '#1e293b' : '#ffffff',
    cardBorder: highContrast ? (isDark ? '#94a3b8' : '#0f172a') : (isDark ? '#334155' : '#e2e8f0'),
    text: highContrast ? (isDark ? '#ffffff' : '#000000') : (isDark ? '#f8fafc' : '#0f172a'),
    textSecondary: highContrast ? (isDark ? '#cbd5e1' : '#334155') : (isDark ? '#94a3b8' : '#64748b'),
    border: highContrast ? (isDark ? '#94a3b8' : '#0f172a') : (isDark ? '#334155' : '#e2e8f0'),
    primary: '#0f766e',
    primaryLight: isDark ? '#134e4a' : '#ccfbf1',
    primaryText: '#0f766e',
    danger: '#ef4444',
    dangerLight: isDark ? '#450a0a' : '#fee2e2',
    warning: '#f59e0b',
    warningLight: isDark ? '#451a03' : '#fef3c7',
    success: '#10b981',
    successLight: isDark ? '#064e3b' : '#d1fae5',
    offline: '#64748b',
    offlineLight: isDark ? '#334155' : '#f1f5f9'
  }), [isDark, highContrast]);

  const value = {
    theme,
    isDark,
    language,
    fontSize,
    fontScale,
    highContrast,
    reducedMotion,
    colors,
    syncError,
    isSyncing,
    updateTheme,
    updateLanguage,
    updateFontSize,
    updateHighContrast,
    updateReducedMotion
  };

  return (
    <ThemeContext.Provider value={value}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used within ThemeProvider');
  }
  return ctx;
}
