import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  Platform,
  StatusBar,
  Alert
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { markNotificationAsReadApi, markAllNotificationsAsReadApi } from '../api/notificationsApi';
import { useAlerts } from '../context/AlertContext';

export default function NotificationsScreen({ onBack }) {
  const { notifications, notificationsError, refreshNotifications } = useAlerts();
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState('ALL'); // 'ALL' | 'UNREAD' | 'CRITICAL'

  useEffect(() => {
    refreshNotifications();
  }, [refreshNotifications]);

  const onRefresh = async () => {
    setRefreshing(true);
    await refreshNotifications();
    setRefreshing(false);
  };

  const handleMarkAsRead = async (item) => {
    if (item.isRead) return;
    try {
      const result = await markNotificationAsReadApi(item.id);
      if (!result.success) throw new Error(result.message);
      await refreshNotifications();
    } catch (err) {
      Alert.alert('Lỗi', err.message || 'Không thể đánh dấu đã đọc.');
    }
  };

  const handleMarkAllRead = async () => {
    try {
      const result = await markAllNotificationsAsReadApi();
      if (!result.success) throw new Error(result.message);
      await refreshNotifications();
    } catch {
      Alert.alert('Lỗi', 'Không thể đánh dấu tất cả đã đọc.');
    }
  };

  // Lọc theo tab
  const filteredNotifications = notifications.filter(n => {
    if (filter === 'UNREAD') return !n.isRead;
    if (filter === 'CRITICAL') return n.severity === 'urgent';
    return true;
  });

  const getIconConfig = (severity) => {
    switch (severity) {
      case 'urgent':
        return { name: 'alert-circle', color: '#ef4444' };
      case 'warning':
        return { name: 'warning', color: '#f59e0b' };
      case 'info':
        return { name: 'shield', color: '#3b82f6' };
      default:
        return { name: 'information-circle', color: '#0f766e' };
    }
  };

  const describe = (item) => {
    const device = item.params?.deviceId || 'thiết bị';
    switch (item.eventCode) {
      case 'DEVICE_ALERT': return ['Cảnh báo thiết bị', `${device}: ${item.params?.alertKind || 'Có cảnh báo mới'}`];
      case 'DEVICE_DISCONNECTED': return ['Thiết bị mất kết nối', `${device} đã ngừng gửi dữ liệu mới.`];
      case 'SESSION_REVOKED': return ['Phiên đăng nhập đã bị thu hồi', `${item.params?.deviceLabel || 'Thiết bị'} · ${item.params?.browserLabel || 'Trình duyệt'}`];
      case 'UNUSUAL_DATA_ACCESS': return ['Truy cập dữ liệu bất thường', `Đã ghi nhận lượt đọc bị từ chối đối với ${device}.`];
      default: return ['Thông báo', 'Có sự kiện mới trong tài khoản.'];
    }
  };

  const formatTime = (isoString) => {
    if (!isoString) return '';
    try {
      const d = new Date(isoString);
      return `${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')} · ${d.getDate()}/${d.getMonth() + 1}`;
    } catch {
      return '';
    }
  };

  const renderItem = ({ item }) => {
    const isUnread = !item.isRead;
    const icon = getIconConfig(item.severity);
    const [title, message] = describe(item);

    return (
      <TouchableOpacity
        style={[styles.itemCard, isUnread && styles.unreadCard]}
        onPress={() => handleMarkAsRead(item)}
        activeOpacity={0.8}
      >
        <View style={styles.itemIconContainer}>
          <Ionicons name={icon.name} size={24} color={icon.color} />
        </View>

        <View style={styles.itemContent}>
          <View style={styles.itemHeaderRow}>
            <Text style={[styles.itemTitle, isUnread && styles.unreadText]} numberOfLines={1}>
              {title}
            </Text>
            <Text style={styles.itemTime}>{formatTime(item.createdAt)}</Text>
          </View>
          <Text style={styles.itemMessage} numberOfLines={3}>
            {message}
          </Text>
        </View>

      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={onBack}>
          <Ionicons name="arrow-back" size={24} color="#1e293b" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Hộp thư thông báo</Text>
        <TouchableOpacity style={styles.readAllBtn} onPress={handleMarkAllRead}>
          <Text style={styles.readAllText}>Đọc tất cả</Text>
        </TouchableOpacity>
      </View>

      {/* Tabs Bộ lọc */}
      <View style={styles.tabBar}>
        <TouchableOpacity
          style={[styles.tab, filter === 'ALL' && styles.activeTab]}
          onPress={() => setFilter('ALL')}
        >
          <Text style={[styles.tabText, filter === 'ALL' && styles.activeTabText]}>
            Tất cả ({notifications.length})
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tab, filter === 'UNREAD' && styles.activeTab]}
          onPress={() => setFilter('UNREAD')}
        >
          <Text style={[styles.tabText, filter === 'UNREAD' && styles.activeTabText]}>
            Chưa đọc ({notifications.filter(n => !n.isRead).length})
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tab, filter === 'CRITICAL' && styles.activeTab]}
          onPress={() => setFilter('CRITICAL')}
        >
          <Text style={[styles.tabText, filter === 'CRITICAL' && styles.activeTabText]}>
            Khẩn cấp
          </Text>
        </TouchableOpacity>
      </View>

      {notificationsError && <Text style={styles.errorText}>{notificationsError}</Text>}
      {(
        <FlatList
          data={filteredNotifications}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          contentContainerStyle={styles.listContent}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#0f766e']} />}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Ionicons name="mail-open-outline" size={52} color="#94a3b8" />
              <Text style={styles.emptyTitle}>Hộp thư sạch sẽ</Text>
              <Text style={styles.emptyText}>
                {filter === 'UNREAD'
                  ? 'Bạn đã đọc toàn bộ thông báo. Không còn thông báo mới.'
                  : filter === 'CRITICAL'
                    ? 'Không có sự cố nguy hiểm nào cần xử lý.'
                    : 'Chưa có thông báo nào được lưu trong hệ thống.'}
              </Text>
            </View>
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8fafc'
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: (Platform.OS === 'android' ? (StatusBar.currentHeight || 24) : 0) + 12,
    paddingBottom: 14,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9'
  },
  backBtn: {
    padding: 6
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0f172a'
  },
  readAllBtn: {
    paddingVertical: 6,
    paddingHorizontal: 10,
    backgroundColor: '#f0fdfa',
    borderRadius: 8
  },
  readAllText: {
    color: '#0f766e',
    fontSize: 12,
    fontWeight: '700'
  },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: '#ffffff',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
    gap: 8
  },
  tab: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 20,
    backgroundColor: '#f1f5f9'
  },
  activeTab: {
    backgroundColor: '#0f766e'
  },
  tabText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748b'
  },
  activeTabText: {
    color: '#ffffff'
  },
  listContent: {
    padding: 16,
    paddingBottom: 30
  },
  itemCard: {
    flexDirection: 'row',
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    alignItems: 'flex-start'
  },
  unreadCard: {
    borderColor: '#99f6e4',
    backgroundColor: '#f0fdfa'
  },
  itemIconContainer: {
    marginRight: 12,
    marginTop: 2
  },
  itemContent: {
    flex: 1
  },
  itemHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4
  },
  itemTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#334155',
    flex: 1,
    marginRight: 8
  },
  unreadText: {
    fontWeight: '800',
    color: '#0f172a'
  },
  itemTime: {
    fontSize: 11,
    color: '#94a3b8'
  },
  itemMessage: {
    fontSize: 12,
    color: '#64748b',
    lineHeight: 16
  },
  deleteBtn: {
    padding: 6,
    marginLeft: 6
  },
  centerBox: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center'
  },
  emptyContainer: {
    padding: 48,
    alignItems: 'center'
  },
  emptyTitle: {
    marginTop: 14,
    fontSize: 16,
    fontWeight: '700',
    color: '#334155'
  },
  emptyText: {
    marginTop: 6,
    fontSize: 13,
    color: '#64748b',
    textAlign: 'center',
    lineHeight: 18
  },
  errorText: { color: '#b91c1c', padding: 14, textAlign: 'center' }
});
