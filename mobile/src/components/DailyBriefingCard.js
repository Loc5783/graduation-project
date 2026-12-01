import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { getDailyBriefingApi } from '../api/humanCentricApi';

export default function DailyBriefingCard() {
  const [briefing, setBriefing] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isDismissed, setIsDismissed] = useState(false);

  useEffect(() => {
    let isMounted = true;
    async function load() {
      try {
        setLoading(true);
        const res = await getDailyBriefingApi();
        if (isMounted && res.success && res.data) {
          setBriefing(res.data);
        }
      } catch (err) {
        console.warn('Lỗi tải bản tin mobile:', err);
      } finally {
        if (isMounted) setLoading(false);
      }
    }
    load();
    return () => { isMounted = false; };
  }, []);

  if (isDismissed) {
    return (
      <TouchableOpacity style={styles.collapsedBar} onPress={() => setIsDismissed(false)}>
        <Ionicons name="newspaper-outline" size={16} color="#0f766e" />
        <Text style={styles.collapsedText}>Xem bản tin Hôm nay ở nhà</Text>
      </TouchableOpacity>
    );
  }

  if (loading || !briefing || !briefing.hasDevices) {
    return null;
  }

  const { summary, highlights = [], deviceStats, historyNote } = briefing;

  const showEvidence = (item) => {
    const evidenceStr = item.rawEvidence
      ? JSON.stringify(item.rawEvidence, null, 2)
      : 'Không có dữ liệu thô.';
    Alert.alert(
      'Dữ liệu cảm biến gốc',
      `Thiết bị: ${item.deviceName}\nThời điểm: ${new Date(item.timestamp).toLocaleTimeString()}\n\nChỉ số thật:\n${evidenceStr}`,
      [{ text: 'Đóng', style: 'cancel' }]
    );
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <Text style={styles.iconHome}>🏡</Text>
          <View>
            <Text style={styles.title}>Hôm nay ở nhà</Text>
            <Text style={styles.note}>{historyNote}</Text>
          </View>
        </View>
        <TouchableOpacity onPress={() => setIsDismissed(true)} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
          <Ionicons name="close" size={18} color="#94a3b8" />
        </TouchableOpacity>
      </View>

      <Text style={styles.summary}>{summary}</Text>

      {deviceStats && (
        <View style={styles.statsRow}>
          <View style={[styles.statPill, styles.statOnline]}>
            <Text style={styles.statOnlineText}>● {deviceStats.online} Trực tuyến</Text>
          </View>
          <View style={[styles.statPill, styles.statStale]}>
            <Text style={styles.statStaleText}>○ {deviceStats.stale} Chờ tin</Text>
          </View>
          <View style={[styles.statPill, styles.statOffline]}>
            <Text style={styles.statOfflineText}>✕ {deviceStats.offline} Ngoại tuyến</Text>
          </View>
        </View>
      )}

      {highlights.length > 0 ? (
        <View style={styles.highlightsContainer}>
          {highlights.map((item) => (
            <TouchableOpacity
              key={item.id}
              style={[
                styles.highlightRow,
                item.severity === 'urgent' ? styles.urgentRow : item.severity === 'warning' ? styles.warningRow : styles.infoRow
              ]}
              onPress={() => showEvidence(item)}
            >
              <View style={{ flex: 1 }}>
                <Text style={styles.highlightTag}>
                  {item.severity === 'urgent' ? '🚨 Khẩn cấp' : item.severity === 'warning' ? '⚠️ Chú ý' : 'ℹ️ Thông tin'}
                </Text>
                <Text style={styles.highlightText}>{item.text}</Text>
              </View>
              <Text style={styles.evidenceBtnText}>Dữ liệu gốc →</Text>
            </TouchableOpacity>
          ))}
        </View>
      ) : (
        <Text style={styles.emptyEvents}>✨ Không có sự kiện an ninh hoặc môi trường bất thường nào hôm nay.</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#f0fdfa',
    borderWidth: 1,
    borderColor: '#ccfbf1',
    borderRadius: 14,
    padding: 14,
    marginHorizontal: 16,
    marginBottom: 14
  },
  collapsedBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginHorizontal: 16,
    marginBottom: 10,
    padding: 8
  },
  collapsedText: {
    fontSize: 13,
    color: '#0f766e',
    fontWeight: '600'
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8
  },
  iconHome: {
    fontSize: 22
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0f766e'
  },
  note: {
    fontSize: 11,
    color: '#64748b'
  },
  summary: {
    fontSize: 13,
    color: '#1e293b',
    lineHeight: 18,
    marginBottom: 10,
    fontWeight: '500'
  },
  statsRow: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 10
  },
  statPill: {
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 12
  },
  statOnline: { backgroundColor: '#dcfce7' },
  statOnlineText: { color: '#16a34a', fontSize: 11, fontWeight: '700' },
  statStale: { backgroundColor: '#fef3c7' },
  statStaleText: { color: '#d97706', fontSize: 11, fontWeight: '700' },
  statOffline: { backgroundColor: '#fee2e2' },
  statOfflineText: { color: '#dc2626', fontSize: 11, fontWeight: '700' },
  highlightsContainer: {
    gap: 6
  },
  highlightRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 8,
    padding: 8,
    gap: 8
  },
  urgentRow: { borderLeftWidth: 4, borderLeftColor: '#ef4444', backgroundColor: '#fef2f2' },
  warningRow: { borderLeftWidth: 4, borderLeftColor: '#f59e0b', backgroundColor: '#fffbeb' },
  infoRow: { borderLeftWidth: 4, borderLeftColor: '#3b82f6', backgroundColor: '#f8fafc' },
  highlightTag: { fontSize: 10, fontWeight: '700', marginBottom: 2 },
  highlightText: { fontSize: 12, color: '#334155', lineHeight: 16 },
  evidenceBtnText: { fontSize: 11, color: '#0f766e', fontWeight: '700' },
  emptyEvents: { fontSize: 12, color: '#64748b', fontStyle: 'italic' }
});
