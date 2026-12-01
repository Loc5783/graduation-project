import { useLanguage } from '../../context/LanguageContext.jsx';
import { usePrivacyDataActions } from './privacy/usePrivacyDataActions.js';
import PrivacyRetentionNote from './privacy/PrivacyRetentionNote.jsx';
import PrivacyExportSection from './privacy/PrivacyExportSection.jsx';
import PrivacyDeleteSection from './privacy/PrivacyDeleteSection.jsx';

export default function PrivacyDataActions({ kind }) {
  const { lang } = useLanguage();
  const actions = usePrivacyDataActions({ lang });

  if (kind === 'retention') {
    return <PrivacyRetentionNote isEn={actions.isEn} copy={actions.copy} />;
  }

  if (kind === 'export') {
    return (
      <PrivacyExportSection
        copy={actions.copy}
        isEn={actions.isEn}
        lang={lang}
        preview={actions.preview}
        busy={actions.busy}
        message={actions.message}
        downloadSuccess={actions.downloadSuccess}
        isOnlyViewer={actions.isOnlyViewer}
        selectedGroups={actions.selectedGroups}
        toggleGroup={actions.toggleGroup}
        days={actions.days}
        setDays={actions.setDays}
        previewLoading={actions.previewLoading}
        showPreviewModal={actions.showPreviewModal}
        setShowPreviewModal={actions.setShowPreviewModal}
        previewData={actions.previewData}
        report={actions.report}
        setReport={actions.setReport}
        csv={actions.csv}
        handlePreview={actions.handlePreview}
        handleDownloadFile={actions.handleDownloadFile}
        showReport={actions.showReport}
      />
    );
  }

  return (
    <PrivacyDeleteSection
      copy={actions.copy}
      busy={actions.busy}
      preview={actions.preview}
      confirming={actions.confirming}
      setConfirming={actions.setConfirming}
      remove={actions.remove}
      message={actions.message}
    />
  );
}
