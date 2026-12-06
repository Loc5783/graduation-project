import React from 'react';
import { View, Text, TouchableOpacity, ScrollView, ActivityIndicator, Modal } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { DATA_GROUPS } from './settingsData';
import { settingsStyles as styles } from './settingsStyles';

const GROUP_LABELS = {
  profile: 'Hồ sơ tài khoản',
  devices: 'Thiết bị thông minh',
  telemetry: 'Dữ liệu đo cảm biến',
  alerts: 'Lịch sử cảnh báo',
  security: 'Nhật ký bảo mật',
  sharing: 'Quyền chia sẻ'
};

const FIELD_LABELS = {
  name: 'Tên',
  email: 'Email',
  role: 'Vai trò',
  createdAt: 'Ngày tạo',
  retentionDays: 'Lưu giữ (ngày)',
  id: 'Mã loại',
  code: 'Mã phần cứng',
  collectionEnabled: 'Thu thập dữ liệu',
  claimedAt: 'Ngày ghép nối',
  deviceId: 'Thiết bị',
  severity: 'Mức độ',
  title: 'Tiêu đề',
  message: 'Nội dung',
  observedAt: 'Thời gian đo',
  event: 'Sự kiện',
  action: 'Hành động'
};

function formatPreviewEntry(item) {
  if (!item || typeof item !== 'object') return String(item ?? '--');
  return Object.entries(item)
    .filter(([, v]) => v !== null && v !== undefined && typeof v !== 'object')
    .slice(0, 6)
    .map(([k, v]) => {
      const label = FIELD_LABELS[k] || k;
      let val = v;
      if (typeof v === 'boolean') val = v ? 'Có' : 'Không';
      else if (k.endsWith('At') && !Number.isNaN(new Date(v).getTime())) {
        val = new Date(v).toLocaleString('vi-VN');
      }
      return `${label}: ${val}`;
    })
    .join('\n');
}

export default function PrivacyExportSection({
  colors,
  fontScale,
  isDark,
  busy,
  retentionDays,
  onSaveRetention,
  selectedGroups,
  onToggleGroup,
  exportDays,
  onSelectExportDays,
  exportFormat,
  onSelectExportFormat,
  isPreviewing,
  onPreviewExport,
  isExporting,
  onExportData,
  previewData,
  isPreviewModalVisible,
  onClosePreviewModal
}) {
  return (
    <>
      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Text style={[styles.cardTitle, { color: colors.text, fontSize: 16 * fontScale }]}>
          Thời gian lưu giữ ưu tiên
        </Text>
        <Text style={[styles.cardDesc, { color: colors.textSecondary, fontSize: 13 * fontScale }]}>
          Áp dụng cho lịch sử thông báo tài khoản. Nhật ký bảo mật và dữ liệu thiết bị có chu kỳ lưu trữ riêng theo chính sách an toàn.
        </Text>
        <View style={styles.choiceRow}>
          {[7, 30, 90].map((days) => (
            <TouchableOpacity
              key={days}
              style={[
                styles.choiceItem,
                { borderColor: colors.border },
                retentionDays === days && { backgroundColor: colors.primaryLight, borderColor: colors.primary }
              ]}
              onPress={() => onSaveRetention(days)}
              disabled={busy}
              accessibilityLabel={`Chọn lưu giữ ${days} ngày`}
              accessibilityRole="button"
            >
              <Text style={[styles.choiceLabel, { color: retentionDays === days ? colors.primary : colors.text, fontSize: 13 * fontScale }]}>
                {days} ngày
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Text style={[styles.cardTitle, { color: colors.text, fontSize: 16 * fontScale }]}>
          Xuất dữ liệu của tôi
        </Text>
        <Text style={[styles.cardDesc, { color: colors.textSecondary, fontSize: 13 * fontScale }]}>
          Chọn các nhóm dữ liệu bạn muốn kiểm tra và tải về máy:
        </Text>

        {DATA_GROUPS.map((g) => {
          const isChecked = selectedGroups.includes(g.id);
          return (
            <TouchableOpacity
              key={g.id}
              style={[styles.checkboxRow, { borderBottomColor: colors.border }]}
              onPress={() => onToggleGroup(g.id)}
              accessibilityLabel={`Chọn nhóm ${g.label}`}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: isChecked }}
            >
              <Ionicons
                name={isChecked ? 'checkbox' : 'square-outline'}
                size={22}
                color={isChecked ? colors.primary : colors.textSecondary}
              />
              <View style={{ flex: 1, marginLeft: 12 }}>
                <Text style={[styles.checkboxLabel, { color: colors.text, fontSize: 14 * fontScale }]}>
                  {g.label}
                </Text>
                <Text style={[styles.checkboxDesc, { color: colors.textSecondary, fontSize: 12 * fontScale }]}>
                  {g.desc}
                </Text>
              </View>
            </TouchableOpacity>
          );
        })}

        <Text style={[styles.fieldLabel, { color: colors.text, fontSize: 14 * fontScale, marginTop: 14 }]}>
          Khoảng thời gian xuất:
        </Text>
        <View style={styles.choiceRow}>
          {[
            [7, '7 ngày qua'],
            [30, '30 ngày qua'],
            [90, '90 ngày qua']
          ].map(([d, lbl]) => (
            <TouchableOpacity
              key={d}
              style={[
                styles.choiceItem,
                { borderColor: colors.border },
                exportDays === d && { backgroundColor: colors.primaryLight, borderColor: colors.primary }
              ]}
              onPress={() => onSelectExportDays(d)}
              accessibilityLabel={`Chọn thời gian ${lbl}`}
              accessibilityRole="button"
            >
              <Text style={[styles.choiceLabel, { color: exportDays === d ? colors.primary : colors.text, fontSize: 12 * fontScale }]}>
                {lbl}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={[styles.fieldLabel, { color: colors.text, fontSize: 14 * fontScale, marginTop: 14 }]}>
          Định dạng tệp:
        </Text>
        <View style={styles.choiceRow}>
          {[
            ['csv', 'CSV (Excel)'],
            ['json', 'JSON kỹ thuật'],
            ['pdf_data', 'PDF Báo cáo']
          ].map(([fmt, lbl]) => (
            <TouchableOpacity
              key={fmt}
              style={[
                styles.choiceItem,
                { borderColor: colors.border },
                exportFormat === fmt && { backgroundColor: colors.primaryLight, borderColor: colors.primary }
              ]}
              onPress={() => onSelectExportFormat(fmt)}
              accessibilityLabel={`Chọn định dạng ${lbl}`}
              accessibilityRole="button"
            >
              <Text style={[styles.choiceLabel, { color: exportFormat === fmt ? colors.primary : colors.text, fontSize: 12 * fontScale }]}>
                {lbl}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <View style={styles.actionBtnRow}>
          <TouchableOpacity
            style={[styles.previewBtn, { borderColor: colors.primary }]}
            onPress={onPreviewExport}
            disabled={isPreviewing}
            accessibilityLabel="Xem trước dữ liệu xuất"
            accessibilityRole="button"
          >
            {isPreviewing ? (
              <ActivityIndicator size="small" color={colors.primary} />
            ) : (
              <>
                <Ionicons name="eye-outline" size={18} color={colors.primary} />
                <Text style={[styles.previewBtnText, { color: colors.primary, fontSize: 13 * fontScale }]}>
                  Xem trước
                </Text>
              </>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.exportBtn, { backgroundColor: colors.primary }]}
            onPress={onExportData}
            disabled={isExporting}
            accessibilityLabel="Tải tệp dữ liệu về máy"
            accessibilityRole="button"
          >
            {isExporting ? (
              <ActivityIndicator size="small" color="#ffffff" />
            ) : (
              <>
                <Ionicons name="download-outline" size={18} color="#ffffff" />
                <Text style={[styles.exportBtnText, { fontSize: 13 * fontScale }]}>
                  {exportFormat === 'pdf_data' ? 'Xuất PDF (A4)' : `Xuất tệp ${exportFormat.toUpperCase()}`}
                </Text>
              </>
            )}
          </TouchableOpacity>
        </View>

        <View style={styles.securityNoticeBox}>
          <Ionicons name="shield-checkmark" size={16} color="#0f766e" />
          <Text style={styles.securityNoticeText}>
            Cam kết bảo vệ: Quá trình xuất tự động loại bỏ mật khẩu, mã ghép nối bí mật, token phiên và cookie nhạy cảm.
          </Text>
        </View>
      </View>

      <Modal
        visible={isPreviewModalVisible}
        animationType="slide"
        transparent={true}
        onRequestClose={onClosePreviewModal}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.text, fontSize: 16 * fontScale }]}>
                Xem trước dữ liệu xuất ({exportDays} ngày)
              </Text>
              <TouchableOpacity onPress={onClosePreviewModal} style={{ padding: 4 }}>
                <Ionicons name="close" size={24} color={colors.text} />
              </TouchableOpacity>
            </View>

            <ScrollView style={{ maxHeight: 420 }}>
              <Text style={[styles.modalSectionTitle, { color: colors.text, fontSize: 14 * fontScale }]}>
                Tổng số lượng bản ghi: {previewData?.totalRecords || 0}
              </Text>

              {previewData?.counts && (
                <View style={styles.countsGrid}>
                  {Object.entries(previewData.counts).map(([k, count]) => (
                    <View key={k} style={[styles.countBadge, { backgroundColor: colors.primaryLight }]}>
                      <Text style={[styles.countBadgeLabel, { color: colors.primary }]}>{k}:</Text>
                      <Text style={[styles.countBadgeVal, { color: colors.primary }]}>{count}</Text>
                    </View>
                  ))}
                </View>
              )}

              {previewData?.warnings && previewData.warnings.length > 0 && (
                <View style={styles.warningBox}>
                  {previewData.warnings.map((w, idx) => (
                    <Text key={idx} style={styles.warningText}>⚠️ {w}</Text>
                  ))}
                </View>
              )}

              <Text style={[styles.modalSectionTitle, { color: colors.text, fontSize: 14 * fontScale, marginTop: 12 }]}>
                Mẫu dữ liệu thực tế (5–8 bản ghi):
              </Text>

              {previewData?.samples && Object.entries(previewData.samples).map(([grp, items]) => (
                <View key={grp} style={{ marginBottom: 12 }}>
                  <Text style={{ fontWeight: '700', color: colors.primary, fontSize: 13 * fontScale, marginBottom: 4 }}>
                    {GROUP_LABELS[grp] || grp.toUpperCase()} ({items?.length || 0} mẫu)
                  </Text>
                  {Array.isArray(items) && items.map((it, idx) => (
                    <Text key={idx} style={[styles.sampleCodeLine, { backgroundColor: isDark ? '#334155' : '#f1f5f9', color: colors.text }]}>
                      {formatPreviewEntry(it)}
                    </Text>
                  ))}
                </View>
              ))}

              <View style={styles.redactedBox}>
                <Text style={{ fontWeight: '700', color: '#0f766e', fontSize: 12 }}>
                  Trường nhạy cảm đã bị ẩn / loại trừ:
                </Text>
                <Text style={{ color: '#334155', fontSize: 11, marginTop: 2 }}>
                  {previewData?.redactedFields?.join(', ')}
                </Text>
              </View>
            </ScrollView>

            <TouchableOpacity
              style={[styles.modalCloseBtn, { backgroundColor: colors.primary }]}
              onPress={onClosePreviewModal}
            >
              <Text style={{ color: '#ffffff', fontWeight: '700' }}>Đóng xem trước</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </>
  );
}
