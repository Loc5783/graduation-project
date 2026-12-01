import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Alert
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';

export default function LoginScreen({ onNavigateRegister }) {
  const { login, serverDiscovery } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const handleLogin = async () => {
    if (!email.trim() || !password) {
      Alert.alert('Lỗi', 'Vui lòng nhập đầy đủ Email và Mật khẩu.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await login({ email: email.trim(), password });
      if (!res.success) {
        if (res.code === 'EMAIL_NOT_VERIFIED') {
          Alert.alert('Cần xác minh email', res.message || 'Vui lòng nhập mã đã gửi đến email.', [
            { text: 'Để sau', style: 'cancel' },
            { text: 'Nhập mã', onPress: () => onNavigateRegister(email.trim().toLowerCase()) }
          ]);
          return;
        }
        Alert.alert('Đăng nhập thất bại', res.message || 'Email hoặc mật khẩu không chính xác.');
      }
    } catch (err) {
      Alert.alert('Lỗi hệ thống', err.message || 'Không thể đăng nhập.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
        {/* Logo & Tiêu đề */}
        <View style={styles.header}>
          <View style={styles.iconCircle}>
            <Ionicons name="shield-checkmark" size={40} color="#0f766e" />
          </View>
          <Text style={styles.brandTitle}>SmartHome Privacy</Text>
          <Text style={styles.subTitle}>Hệ thống giám sát an ninh & cảnh báo trực tiếp</Text>
        </View>

        {/* Form đăng nhập */}
        <View style={styles.formCard}>
          <Text style={styles.formTitle}>Đăng nhập</Text>

          {/* Email */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Email</Text>
            <View style={styles.inputWrapper}>
              <Ionicons name="mail-outline" size={20} color="#6b7280" style={styles.inputIcon} />
              <TextInput
                style={styles.input}
                placeholder="vidu@example.com"
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
              />
            </View>
          </View>

          {/* Mật khẩu */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Mật khẩu</Text>
            <View style={styles.inputWrapper}>
              <Ionicons name="lock-closed-outline" size={20} color="#6b7280" style={styles.inputIcon} />
              <TextInput
                style={styles.input}
                placeholder="Nhập mật khẩu"
                value={password}
                onChangeText={setPassword}
                secureTextEntry={!showPassword}
                autoCapitalize="none"
              />
              <TouchableOpacity
                onPress={() => setShowPassword(!showPassword)}
                style={styles.eyeBtn}
              >
                <Ionicons
                  name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                  size={20}
                  color="#6b7280"
                />
              </TouchableOpacity>
            </View>
          </View>

          {/* Nút đăng nhập */}
          <TouchableOpacity
            style={[styles.loginBtn, isSubmitting && styles.disabledBtn]}
            onPress={handleLogin}
            disabled={isSubmitting}
            activeOpacity={0.8}
          >
            {isSubmitting ? (
              <ActivityIndicator color="#ffffff" />
            ) : (
              <Text style={styles.loginBtnText}>Đăng nhập</Text>
            )}
          </TouchableOpacity>

          {/* Chuyển sang đăng ký */}
          <View style={styles.registerRow}>
            <Text style={styles.registerPrompt}>Chưa có tài khoản? </Text>
            <TouchableOpacity onPress={() => onNavigateRegister()}>
              <Text style={styles.registerLink}>Đăng ký ngay</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Trạng thái kết nối tự động; người dùng không cần nhập địa chỉ IP. */}
        <View style={styles.serverCard}>
          <View style={styles.serverHeader}>
            <Ionicons name="server-outline" size={18} color="#4b5563" />
            <Text style={styles.serverHeaderText}>
              {serverDiscovery?.status === 'connected'
                ? 'Đã kết nối máy chủ tự động'
                : serverDiscovery?.status === 'searching'
                  ? 'Đang tìm máy chủ...'
                  : 'Chưa tìm thấy máy chủ'}
            </Text>
            <View style={[
              styles.connectionDot,
              serverDiscovery?.status === 'connected' && styles.connectionDotOnline
            ]} />
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8fafc'
  },
  scrollContent: {
    padding: 24,
    justifyContent: 'center',
    minHeight: '100%'
  },
  header: {
    alignItems: 'center',
    marginBottom: 28
  },
  iconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#ccfbf1',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12
  },
  brandTitle: {
    fontSize: 26,
    fontWeight: '800',
    color: '#0f766e',
    letterSpacing: -0.5
  },
  subTitle: {
    fontSize: 13,
    color: '#64748b',
    marginTop: 4,
    textAlign: 'center'
  },
  formCard: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 4,
    borderWidth: 1,
    borderColor: '#e2e8f0'
  },
  formTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1e293b',
    marginBottom: 18
  },
  inputGroup: {
    marginBottom: 16
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: '#475569',
    marginBottom: 6
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 48
  },
  inputIcon: {
    marginRight: 8
  },
  input: {
    flex: 1,
    fontSize: 15,
    color: '#0f172a'
  },
  eyeBtn: {
    padding: 4
  },
  loginBtn: {
    backgroundColor: '#0f766e',
    borderRadius: 12,
    height: 48,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 8,
    shadowColor: '#0f766e',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 5,
    elevation: 3
  },
  disabledBtn: {
    opacity: 0.6
  },
  loginBtnText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '700'
  },
  registerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 18
  },
  registerPrompt: {
    fontSize: 13,
    color: '#64748b'
  },
  registerLink: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0f766e'
  },
  serverCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 12,
    marginTop: 20,
    borderWidth: 1,
    borderColor: '#e2e8f0'
  },
  serverHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between'
  },
  serverHeaderText: {
    flex: 1,
    fontSize: 12,
    color: '#475569',
    marginHorizontal: 8
  },
  connectionDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: '#f59e0b'
  },
  connectionDotOnline: {
    backgroundColor: '#10b981'
  }
});
