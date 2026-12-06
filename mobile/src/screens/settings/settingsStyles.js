import { StyleSheet, Platform, StatusBar } from 'react-native';

export const settingsStyles = StyleSheet.create({
  container: {
    flex: 1
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: (Platform.OS === 'android' ? (StatusBar.currentHeight || 24) : 0) + 12,
    paddingBottom: 14,
    borderBottomWidth: 1
  },
  backBtn: {
    padding: 6
  },
  headerTitle: {
    fontWeight: '700'
  },
  content: {
    padding: 16,
    paddingBottom: 40
  },
  errorBanner: {
    backgroundColor: '#fee2e2',
    color: '#991b1b',
    padding: 10,
    borderRadius: 8,
    marginBottom: 14,
    fontSize: 13,
    fontWeight: '500'
  },
  savedBanner: {
    backgroundColor: '#d1fae5',
    color: '#065f46',
    padding: 10,
    borderRadius: 8,
    marginBottom: 14,
    fontSize: 13,
    fontWeight: '600'
  },
  menuCard: {
    borderRadius: 14,
    borderWidth: 1,
    overflow: 'hidden',
    marginBottom: 16
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderBottomWidth: 1
  },
  menuIconCircle: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14
  },
  menuTextGroup: {
    flex: 1
  },
  menuText: {
    fontWeight: '600'
  },
  menuSubText: {
    marginTop: 2
  },
  card: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 16,
    marginBottom: 16
  },
  cardTitle: {
    fontWeight: '700',
    marginBottom: 6
  },
  cardDesc: {
    lineHeight: 18,
    marginBottom: 12
  },
  choiceRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 6
  },
  choiceItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1
  },
  choiceLabel: {
    fontWeight: '600'
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderTopWidth: 1
  },
  switchTitle: {
    fontWeight: '600',
    marginBottom: 2
  },
  switchDesc: {
    lineHeight: 16
  },
  previewSampleBox: {
    borderRadius: 10,
    borderWidth: 1,
    padding: 14,
    marginTop: 6
  },
  checkboxRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingVertical: 10,
    borderBottomWidth: 1
  },
  checkboxLabel: {
    fontWeight: '600'
  },
  checkboxDesc: {
    marginTop: 2,
    lineHeight: 16
  },
  fieldLabel: {
    fontWeight: '600',
    marginBottom: 6
  },
  actionBtnRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 18
  },
  previewBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 11,
    borderRadius: 10,
    borderWidth: 1.5,
    gap: 6
  },
  previewBtnText: {
    fontWeight: '700'
  },
  exportBtn: {
    flex: 1.2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 11,
    borderRadius: 10,
    gap: 6
  },
  exportBtnText: {
    color: '#ffffff',
    fontWeight: '700'
  },
  securityNoticeBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#f0fdfa',
    padding: 10,
    borderRadius: 8,
    marginTop: 14,
    gap: 8
  },
  securityNoticeText: {
    flex: 1,
    fontSize: 11,
    color: '#0f766e',
    lineHeight: 15
  },
  accordionItem: {
    borderBottomWidth: 1,
    paddingVertical: 10
  },
  accordionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10
  },
  accordionTitle: {
    flex: 1,
    fontWeight: '600'
  },
  accordionBody: {
    marginTop: 8,
    padding: 12,
    borderRadius: 8,
    gap: 6
  },
  accordionLine: {
    lineHeight: 18
  },
  input: {
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 14
  },
  textArea: {
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    textAlignVertical: 'top',
    minHeight: 100
  },
  topicRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 4,
    marginBottom: 8
  },
  topicChip: {
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 16,
    borderWidth: 1
  },
  topicChipText: {
    fontWeight: '500'
  },
  submitSupportBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 10,
    marginTop: 14,
    gap: 8
  },
  submitSupportText: {
    color: '#ffffff',
    fontWeight: '700'
  },
  urlInput: {
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 14,
    marginBottom: 10
  },
  urlBtnRow: {
    flexDirection: 'row',
    gap: 10
  },
  urlBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 8
  },
  urlBtnText: {
    color: '#ffffff',
    fontWeight: '600',
    fontSize: 13
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '700'
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 8
  },
  actionBtnText: {
    color: '#ffffff',
    fontWeight: '600',
    fontSize: 13
  },
  alertTipCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: 12,
    borderRadius: 10,
    borderWidth: 1
  },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 10,
    borderWidth: 1,
    gap: 8,
    marginTop: 4
  },
  logoutBtnText: {
    color: '#ef4444',
    fontWeight: '700'
  },
  fieldDesc: {
    marginTop: 4
  },
  activityLine: {
    paddingVertical: 4
  },
  sessionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1
  },
  dangerButton: {
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 8
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16
  },
  modalCard: {
    width: '100%',
    maxHeight: '85%',
    borderRadius: 16,
    borderWidth: 1,
    padding: 16
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0'
  },
  modalTitle: {
    fontWeight: '700'
  },
  modalSectionTitle: {
    fontWeight: '700',
    marginBottom: 8
  },
  countsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 10
  },
  countBadge: {
    flexDirection: 'row',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    gap: 4
  },
  countBadgeLabel: {
    fontSize: 12,
    fontWeight: '600'
  },
  countBadgeVal: {
    fontSize: 12,
    fontWeight: '700'
  },
  warningBox: {
    backgroundColor: '#fef3c7',
    padding: 8,
    borderRadius: 6,
    marginBottom: 8
  },
  warningText: {
    color: '#92400e',
    fontSize: 12,
    lineHeight: 16
  },
  sampleCodeLine: {
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
    fontSize: 11,
    padding: 6,
    borderRadius: 4,
    marginBottom: 4
  },
  redactedBox: {
    backgroundColor: '#ccfbf1',
    padding: 8,
    borderRadius: 6,
    marginTop: 8
  },
  modalCloseBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 11,
    borderRadius: 8,
    marginTop: 12
  }
});
