import React, { useEffect, useState } from 'react';
import { Modal, View, Text, StyleSheet, TouchableOpacity, Animated } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAudioPlayer, setAudioModeAsync } from 'expo-audio';
import { useAlerts } from '../context/AlertContext';
import { vibrateAlarm, cancelAlarmVibration } from '../utils/alarmVibration';

// Còi báo động phát lặp lại khi có cảnh báo NGUY HIỂM (CRITICAL) đang hiển thị toàn màn hình.
// LƯU Ý: cần chạy "npx expo install expo-audio" trong thư mục mobile trước khi build,
// nếu chưa có gói này ứng dụng sẽ không build được (xem README/hướng dẫn đi kèm).
const ALARM_SOUND = require('../../assets/alarm.wav');

// Thao tác trên player để ngoài component: player là đối tượng native, không phải state React.
function startAlarmSound(player) {
  player.loop = true;
  player.play();
}

function stopAlarmSound(player, rewind = false) {
  try {
    player.pause();
    if (rewind) player.seekTo(0);
  } catch {
    // bỏ qua nếu player chưa sẵn sàng
  }
}

/**
 * Lớp phủ toàn màn hình màu đỏ khi có cảnh báo NGUY HIỂM (gas, cạy cửa, quá tải điện...).
 * Kết hợp: rung liên tục + còi báo động lặp lại + nút hành động lớn, để không thể bỏ sót
 * ngay cả khi điện thoại đang ở chế độ im lặng hoặc màn hình khác đang mở.
 */
export default function CriticalAlertOverlay({ onOpenAlerts }) {
  const { activeAlerts, dismissAlert, isVibrationEnabled } = useAlerts();
  const criticalAlert = activeAlerts.find((a) => a.severity === 'CRITICAL') || null;
  const visible = Boolean(criticalAlert);

  const [pulseAnim] = useState(() => new Animated.Value(1));
  const player = useAudioPlayer(ALARM_SOUND);

  useEffect(() => {
    let loopAnim;

    if (visible) {
      // 1. Rung liên tục theo nhịp còi báo động
      if (isVibrationEnabled) {
        vibrateAlarm([0, 600, 300, 600], true);
      }

      // 2. Phát còi báo động lặp lại, kể cả khi điện thoại đang ở chế độ im lặng
      (async () => {
        try {
          await setAudioModeAsync({ playsInSilentMode: true, interruptionMode: 'doNotMix' });
          startAlarmSound(player);
        } catch {
          // Thiết bị không hỗ trợ phát âm thanh: vẫn còn rung + toàn màn hình đỏ cảnh báo
        }
      })();

      // 3. Icon cảnh báo nhấp nháy phóng to/thu nhỏ để thu hút chú ý
      loopAnim = Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, { toValue: 1.12, duration: 450, useNativeDriver: true }),
          Animated.timing(pulseAnim, { toValue: 1, duration: 450, useNativeDriver: true })
        ])
      );
      loopAnim.start();
    } else {
      cancelAlarmVibration();
      stopAlarmSound(player, true);
    }

    return () => {
      cancelAlarmVibration();
      loopAnim?.stop();
      stopAlarmSound(player);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, criticalAlert?.id, isVibrationEnabled]);

  if (!criticalAlert) return null;

  return (
    <Modal
      visible={visible}
      animationType="fade"
      transparent={false}
      statusBarTranslucent
      onRequestClose={() => {}}
    >
      <View style={styles.container}>
        <Animated.View style={[styles.iconCircle, { transform: [{ scale: pulseAnim }] }]}>
          <Ionicons name="warning" size={72} color="#dc2626" />
        </Animated.View>
        <Text style={styles.badge}>CẢNH BÁO KHẨN CẤP</Text>
        {criticalAlert.deviceName && (
          <View style={styles.devicePill}>
            <Ionicons name="hardware-chip-outline" size={16} color="#ffffff" />
            <Text style={styles.devicePillText}>Thiết bị: {criticalAlert.deviceName}</Text>
          </View>
        )}
        <Text style={styles.title}>{criticalAlert.title}</Text>
        <Text style={styles.message}>{criticalAlert.message}</Text>

        <TouchableOpacity
          style={styles.primaryBtn}
          activeOpacity={0.85}
          onPress={() => {
            cancelAlarmVibration();
            dismissAlert(criticalAlert.id);
          }}
        >
          <Text style={styles.primaryBtnText}>TẮT BÁO ĐỘNG & DỪNG RUNG</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.secondaryBtn}
          activeOpacity={0.7}
          onPress={() => {
            cancelAlarmVibration();
            dismissAlert(criticalAlert.id);
            onOpenAlerts?.();
          }}
        >
          <Text style={styles.secondaryBtnText}>Xem chi tiết & Xử lý</Text>
        </TouchableOpacity>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#dc2626',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28
  },
  iconCircle: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
    shadowColor: '#000',
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 8
  },
  badge: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 2,
    marginBottom: 10,
    opacity: 0.9
  },
  devicePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(0, 0, 0, 0.25)',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 999,
    marginBottom: 14
  },
  devicePillText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '700'
  },
  title: {
    color: '#ffffff',
    fontSize: 22,
    fontWeight: '800',
    textAlign: 'center',
    marginBottom: 12
  },
  message: {
    color: '#fee2e2',
    fontSize: 15,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 36
  },
  primaryBtn: {
    backgroundColor: '#ffffff',
    paddingVertical: 16,
    paddingHorizontal: 28,
    borderRadius: 14,
    width: '100%',
    alignItems: 'center',
    marginBottom: 14
  },
  primaryBtnText: {
    color: '#dc2626',
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: 0.5
  },
  secondaryBtn: {
    paddingVertical: 10,
    paddingHorizontal: 20
  },
  secondaryBtnText: {
    color: '#fecaca',
    fontSize: 14,
    fontWeight: '600',
    textDecorationLine: 'underline'
  }
});
