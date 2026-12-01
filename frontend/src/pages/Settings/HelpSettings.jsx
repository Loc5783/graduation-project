import { useLanguage } from '../../context/LanguageContext.jsx';
import { useAuthContext } from '../../context/AuthContext.jsx';
import HelpGuidesSection from './help/HelpGuidesSection.jsx';
import SupportContactForm from './help/SupportContactForm.jsx';
import './HelpSettings.css';

export default function HelpSettings() {
  const { lang } = useLanguage();
  const { currentUser } = useAuthContext();
  const isEn = lang === 'en';

  return (
    <div className="help-settings-page">
      <div className="settings-page-header">
        <h2 className="settings-page-title">{isEn ? 'Help & Support' : 'Trợ giúp & Hỗ trợ kỹ thuật'}</h2>
        <p className="settings-page-desc">
          {isEn
            ? 'Guides for common smart home tasks, safety guidelines, FAQ, and direct technical support.'
            : 'Hướng dẫn sử dụng các tình huống thực tế, lưu ý an toàn, câu hỏi thường gặp và gửi yêu cầu hỗ trợ.'}
        </p>
      </div>

      <HelpGuidesSection isEn={isEn} />
      <SupportContactForm currentUser={currentUser} isEn={isEn} />
    </div>
  );
}
