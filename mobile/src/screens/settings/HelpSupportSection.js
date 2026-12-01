import React from 'react';
import { View, Text, TouchableOpacity, TextInput, Switch, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { HELP_SECTIONS, SUPPORT_EMAIL, SUPPORT_TOPICS } from './settingsData';
import { settingsStyles as styles } from './settingsStyles';

export default function HelpSupportSection({
  colors,
  fontScale,
  isDark,
  currentUser,
  expandedHelp,
  onToggleHelp,
  supportName,
  onChangeSupportName,
  supportTopic,
  onSelectTopic,
  supportMessage,
  onChangeSupportMessage,
  includeDiagnostics,
  onToggleDiagnostics,
  isSendingSupport,
  onSendSupport
}) {
  return (
    <>
      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Text style={[styles.cardTitle, { color: colors.text, fontSize: 16 * fontScale }]}>
          Cẩm nang sử dụng & Hướng dẫn an ninh
        </Text>
        <Text style={[styles.cardDesc, { color: colors.textSecondary, fontSize: 13 * fontScale }]}>
          Nhấn vào từng chủ đề để xem hướng dẫn chi tiết và cách xử lý sự cố an toàn:
        </Text>

        {HELP_SECTIONS.map((sec) => {
          const isOpen = expandedHelp === sec.id;
          return (
            <View key={sec.id} style={[styles.accordionItem, { borderBottomColor: colors.border }]}>
              <TouchableOpacity
                style={styles.accordionHeader}
                onPress={() => onToggleHelp(isOpen ? null : sec.id)}
                accessibilityLabel={`Mở mục ${sec.title}`}
                accessibilityRole="button"
              >
                <Ionicons name={sec.icon} size={20} color={colors.primary} />
                <Text style={[styles.accordionTitle, { color: colors.text, fontSize: 14 * fontScale }]}>
                  {sec.title}
                </Text>
                <Ionicons
                  name={isOpen ? 'chevron-up' : 'chevron-down'}
                  size={18}
                  color={colors.textSecondary}
                />
              </TouchableOpacity>

              {isOpen && (
                <View style={[styles.accordionBody, { backgroundColor: isDark ? '#334155' : '#f8fafc' }]}>
                  {sec.content.map((line, idx) => (
                    <Text key={idx} style={[styles.accordionLine, { color: colors.text, fontSize: 13 * fontScale }]}>
                      {line}
                    </Text>
                  ))}
                </View>
              )}
            </View>
          );
        })}
      </View>

      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Text style={[styles.cardTitle, { color: colors.text, fontSize: 16 * fontScale }]}>
          Liên hệ hỗ trợ kỹ thuật
        </Text>
        <Text style={[styles.cardDesc, { color: colors.textSecondary, fontSize: 13 * fontScale }]}>
          Gửi yêu cầu trực tiếp tới hòm thư quản trị viên ({SUPPORT_EMAIL}). Chúng tôi sẽ phản hồi qua email tài khoản của bạn.
        </Text>

        <Text style={[styles.fieldLabel, { color: colors.text, fontSize: 13 * fontScale }]}>
          Họ và tên người gửi:
        </Text>
        <TextInput
          style={[styles.input, { backgroundColor: isDark ? '#334155' : '#f8fafc', color: colors.text, borderColor: colors.border }]}
          value={supportName}
          onChangeText={onChangeSupportName}
          placeholder="Nhập họ tên của bạn"
          placeholderTextColor={colors.textSecondary}
          accessibilityLabel="Họ và tên người gửi"
        />

        <Text style={[styles.fieldLabel, { color: colors.text, fontSize: 13 * fontScale, marginTop: 10 }]}>
          Email phản hồi:
        </Text>
        <TextInput
          style={[styles.input, { backgroundColor: isDark ? '#1e293b' : '#f1f5f9', color: colors.textSecondary, borderColor: colors.border }]}
          value={currentUser?.email || ''}
          editable={false}
          accessibilityLabel="Email phản hồi (chỉ đọc)"
        />

        <Text style={[styles.fieldLabel, { color: colors.text, fontSize: 13 * fontScale, marginTop: 10 }]}>
          Chủ đề hỗ trợ:
        </Text>
        <View style={styles.topicRow}>
          {SUPPORT_TOPICS.map(([tp, lbl]) => (
            <TouchableOpacity
              key={tp}
              style={[
                styles.topicChip,
                { borderColor: colors.border },
                supportTopic === tp && { backgroundColor: colors.primaryLight, borderColor: colors.primary }
              ]}
              onPress={() => onSelectTopic(tp)}
              accessibilityLabel={`Chọn chủ đề ${lbl}`}
              accessibilityRole="button"
            >
              <Text style={[styles.topicChipText, { color: supportTopic === tp ? colors.primary : colors.text, fontSize: 12 * fontScale }]}>
                {lbl}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 12 }}>
          <Text style={[styles.fieldLabel, { color: colors.text, fontSize: 13 * fontScale }]}>
            Nội dung chi tiết (tối thiểu 20 ký tự):
          </Text>
          <Text style={{ fontSize: 11, color: supportMessage.length < 20 ? '#ef4444' : colors.textSecondary }}>
            {supportMessage.length}/3000
          </Text>
        </View>
        <TextInput
          style={[styles.textArea, { backgroundColor: isDark ? '#334155' : '#f8fafc', color: colors.text, borderColor: colors.border }]}
          value={supportMessage}
          onChangeText={onChangeSupportMessage}
          placeholder="Mô tả cụ thể sự cố bạn gặp phải, tên thiết bị hoặc thời điểm xảy ra..."
          placeholderTextColor={colors.textSecondary}
          multiline={true}
          numberOfLines={5}
          maxLength={3000}
          accessibilityLabel="Nội dung yêu cầu hỗ trợ"
        />

        <View style={[styles.switchRow, { borderTopWidth: 0, marginTop: 10, paddingVertical: 6 }]}>
          <View style={{ flex: 1, marginRight: 10 }}>
            <Text style={[styles.switchTitle, { color: colors.text, fontSize: 13 * fontScale }]}>
              Đính kèm thông tin chẩn đoán an toàn
            </Text>
            <Text style={[styles.switchDesc, { color: colors.textSecondary, fontSize: 11 * fontScale }]}>
              Bao gồm phiên bản app, hệ điều hành và địa chỉ IP che mờ để kỹ thuật xử lý nhanh hơn (không gửi mật khẩu/token).
            </Text>
          </View>
          <Switch
            value={includeDiagnostics}
            onValueChange={onToggleDiagnostics}
            trackColor={{ false: '#cbd5e1', true: colors.primary }}
            thumbColor="#ffffff"
            accessibilityLabel="Bật hoặc tắt đính kèm chẩn đoán"
          />
        </View>

        <TouchableOpacity
          style={[
            styles.submitSupportBtn,
            { backgroundColor: colors.primary },
            (supportMessage.trim().length < 20 || isSendingSupport) && { opacity: 0.6 }
          ]}
          onPress={onSendSupport}
          disabled={supportMessage.trim().length < 20 || isSendingSupport}
          accessibilityLabel="Gửi yêu cầu hỗ trợ kỹ thuật"
          accessibilityRole="button"
        >
          {isSendingSupport ? (
            <ActivityIndicator size="small" color="#ffffff" />
          ) : (
            <>
              <Ionicons name="mail-outline" size={18} color="#ffffff" />
              <Text style={[styles.submitSupportText, { fontSize: 14 * fontScale }]}>
                Gửi yêu cầu hỗ trợ
              </Text>
            </>
          )}
        </TouchableOpacity>
      </View>
    </>
  );
}
