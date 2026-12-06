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
  Alert,
  Image
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';

export default function LoginScreen({ onNavigateRegister }) {
  const { login, verifyLogin } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  // Đăng nhập 2 bước (bật trong Cài đặt bảo mật trên web): mã 6 số gửi qua email.
  const [challengeId, setChallengeId] = useState(null);
  const [securityCode, setSecurityCode] = useState('');

  const handleLogin = async () => {
    if (!email.trim() || !password) {
      Alert.alert('Lỗi', 'Vui lòng nhập đầy đủ Email và Mật khẩu.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await login({ email: email.trim(), password });
      if (res.success && res.code === 'TWO_FACTOR_REQUIRED' && /^[a-f0-9]{64}$/.test(res.data?.challengeId || '')) {
        setChallengeId(res.data.challengeId);
        setSecurityCode('');
        return;
      }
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

  const handleVerifyCode = async () => {
    if (!/^\d{6}$/.test(securityCode)) {
      Alert.alert('Lỗi', 'Mã bảo mật gồm 6 chữ số.');
      return;
    }
    setIsSubmitting(true);
    try {
      const res = await verifyLogin({ challengeId, code: securityCode });
      if (!res.success) {
        Alert.alert('Mã không đúng', res.message || 'Mã không hợp lệ, hết hạn hoặc đã được sử dụng.');
      }
    } catch (err) {
      Alert.alert('Lỗi hệ thống', err.message || 'Không thể xác minh mã.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const cancelChallenge = () => {
    setChallengeId(null);
    setSecurityCode('');
    setPassword('');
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
            <Image source={require('../../assets/icon.png')} style={styles.brandImage} />
          </View>
          <Text style={styles.brandTitle}>SmartHome Privacy</Text>
          <Text style={styles.subTitle}>Hệ thống giám sát an ninh & cảnh báo trực tiếp</Text>
        </View>

        {challengeId ? (
          <View style={styles.formCard}>
            <Text style={styles.formTitle}>Xác thực hai bước</Text>
            <Text style={styles.codeHint}>
              Nhập mã 6 số vừa gửi đến email của bạn. Mã hết hạn sau 10 phút. Không chia sẻ mã với bất kỳ ai.
            </Text>
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Mã bảo mật</Text>
              <View style={styles.inputWrapper}>
                <Ionicons name="keypad-outline" size={20} color="#6b7280" style={styles.inputIcon} />
                <TextInput
                  style={[styles.input, styles.codeInput]}
                  placeholder="123456"
                  value={securityCode}
                  onChangeText={(text) => setSecurityCode(text.replace(/\D/g, '').slice(0, 6))}
                  keyboardType="number-pad"
                  textContentType="oneTimeCode"
                  autoComplete="one-time-code"
                  maxLength={6}
                  autoFocus
                />
              </View>
            </View>
            <TouchableOpacity
              style={[styles.loginBtn, isSubmitting && styles.disabledBtn]}
              onPress={handleVerifyCode}
              disabled={isSubmitting}
              activeOpacity={0.8}
            >
              {isSubmitting ? (
                <ActivityIndicator color="#ffffff" />
              ) : (
                <Text style={styles.loginBtnText}>Xác nhận</Text>
              )}
            </TouchableOpacity>
            <TouchableOpacity onPress={cancelChallenge} style={styles.registerRow} disabled={isSubmitting}>
              <Text style={styles.registerLink}>Quay lại đăng nhập</Text>
            </TouchableOpacity>
          </View>
        ) : (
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
        )}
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
  brandImage: {
    width: 72,
    height: 72,
    borderRadius: 16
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
  codeHint: {
    fontSize: 13,
    color: '#475569',
    marginBottom: 14,
    lineHeight: 19
  },
  codeInput: {
    letterSpacing: 6,
    fontSize: 18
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
  }
});
