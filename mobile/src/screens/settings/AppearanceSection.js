import React from 'react';
import { View, Text, TouchableOpacity, Switch } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { settingsStyles as styles } from './settingsStyles';

export default function AppearanceSection({
  colors,
  fontScale,
  theme,
  updateTheme,
  language,
  updateLanguage,
  fontSize,
  updateFontSize,
  highContrast,
  updateHighContrast,
  reducedMotion,
  updateReducedMotion
}) {
  return (
    <>
      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Text style={[styles.cardTitle, { color: colors.text, fontSize: 16 * fontScale }]}>
          Chủ đề
        </Text>
        <View style={styles.choiceRow}>
          {[
            ['system', 'Theo hệ thống', 'phone-portrait-outline'],
            ['light', 'Sáng', 'sunny-outline'],
            ['dark', 'Tối', 'moon-outline']
          ].map(([val, lbl, ic]) => (
            <TouchableOpacity
              key={val}
              style={[
                styles.choiceItem,
                { borderColor: colors.border },
                theme === val && { backgroundColor: colors.primaryLight, borderColor: colors.primary }
              ]}
              onPress={() => updateTheme(val)}
              accessibilityLabel={`Chọn chủ đề ${lbl}`}
              accessibilityRole="button"
            >
              <Ionicons name={ic} size={18} color={theme === val ? colors.primary : colors.textSecondary} />
              <Text style={[styles.choiceLabel, { color: theme === val ? colors.primary : colors.text, fontSize: 13 * fontScale }]}>
                {lbl}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={[styles.cardTitle, { color: colors.text, fontSize: 16 * fontScale, marginTop: 16 }]}>
          Ngôn ngữ
        </Text>
        <View style={styles.choiceRow}>
          {[
            ['vi', 'Tiếng Việt'],
            ['en', 'English']
          ].map(([val, lbl]) => (
            <TouchableOpacity
              key={val}
              style={[
                styles.choiceItem,
                { borderColor: colors.border },
                language === val && { backgroundColor: colors.primaryLight, borderColor: colors.primary }
              ]}
              onPress={() => updateLanguage(val)}
              accessibilityLabel={`Chọn ngôn ngữ ${lbl}`}
              accessibilityRole="button"
            >
              <Text style={[styles.choiceLabel, { color: language === val ? colors.primary : colors.text, fontSize: 13 * fontScale }]}>
                {lbl}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={[styles.cardTitle, { color: colors.text, fontSize: 16 * fontScale, marginTop: 16 }]}>
          Cỡ chữ
        </Text>
        <View style={styles.choiceRow}>
          {[
            ['small', 'Nhỏ (90%)'],
            ['medium', 'Vừa (100%)'],
            ['large', 'Lớn (115%)']
          ].map(([val, lbl]) => (
            <TouchableOpacity
              key={val}
              style={[
                styles.choiceItem,
                { borderColor: colors.border },
                fontSize === val && { backgroundColor: colors.primaryLight, borderColor: colors.primary }
              ]}
              onPress={() => updateFontSize(val)}
              accessibilityLabel={`Chọn cỡ chữ ${lbl}`}
              accessibilityRole="button"
            >
              <Text style={[styles.choiceLabel, { color: fontSize === val ? colors.primary : colors.text, fontSize: 13 * fontScale }]}>
                {lbl}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <View style={[styles.switchRow, { borderTopColor: colors.border, marginTop: 20 }]}>
          <View style={{ flex: 1, marginRight: 12 }}>
            <Text style={[styles.switchTitle, { color: colors.text, fontSize: 14 * fontScale }]}>
              Tương phản cao
            </Text>
            <Text style={[styles.switchDesc, { color: colors.textSecondary, fontSize: 12 * fontScale }]}>
              Làm rõ đường viền thẻ và tăng độ tương phản chữ đọc.
            </Text>
          </View>
          <Switch
            value={highContrast}
            onValueChange={updateHighContrast}
            trackColor={{ false: '#cbd5e1', true: colors.primary }}
            thumbColor="#ffffff"
            accessibilityLabel="Bật hoặc tắt tương phản cao"
          />
        </View>

        <View style={[styles.switchRow, { borderTopColor: colors.border }]}>
          <View style={{ flex: 1, marginRight: 12 }}>
            <Text style={[styles.switchTitle, { color: colors.text, fontSize: 14 * fontScale }]}>
              Giảm chuyển động
            </Text>
            <Text style={[styles.switchDesc, { color: colors.textSecondary, fontSize: 12 * fontScale }]}>
              Hạn chế hiệu ứng hoạt họa và chuyển cảnh phức tạp.
            </Text>
          </View>
          <Switch
            value={reducedMotion}
            onValueChange={updateReducedMotion}
            trackColor={{ false: '#cbd5e1', true: colors.primary }}
            thumbColor="#ffffff"
            accessibilityLabel="Bật hoặc tắt giảm chuyển động"
          />
        </View>
      </View>

      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Text style={[styles.cardTitle, { color: colors.text, fontSize: 15 * fontScale }]}>
          Xem trước giao diện thực tế
        </Text>
        <View style={[styles.previewSampleBox, { backgroundColor: colors.background, borderColor: colors.cardBorder }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8, gap: 10 }}>
            <Ionicons name="shield-checkmark" size={24} color={colors.primary} />
            <Text style={{ fontWeight: '700', color: colors.text, fontSize: 15 * fontScale }}>
              SmartHome Privacy Dashboard
            </Text>
          </View>
          <Text style={{ color: colors.textSecondary, fontSize: 13 * fontScale, lineHeight: 18 * fontScale }}>
            Đoạn văn bản mẫu kiểm tra cỡ chữ, màu sắc và mức độ tương phản theo thiết lập hiện tại của bạn.
          </Text>
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
            <View style={{ backgroundColor: colors.primary, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 6 }}>
              <Text style={{ color: '#ffffff', fontWeight: '700', fontSize: 12 * fontScale }}>Nút chính</Text>
            </View>
            <View style={{ backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 6 }}>
              <Text style={{ color: colors.text, fontWeight: '600', fontSize: 12 * fontScale }}>Nút phụ</Text>
            </View>
          </View>
        </View>
      </View>
    </>
  );
}
