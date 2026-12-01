import { FAQ_ITEMS, GUIDES } from './helpContent.js';

export default function HelpGuidesSection({ isEn }) {
  return (
    <>
      <section className="settings-section-group help-section">
        <h3 className="settings-group-heading">
          {isEn ? 'System Usage Guides' : 'Hướng dẫn sử dụng thực tế'}
        </h3>
        <p className="settings-group-desc">
          {isEn
            ? 'Step-by-step procedures for operating and troubleshooting your smart home privacy system.'
            : 'Các bước thao tác chuẩn cho các tình huống phổ biến trong quá trình vận hành hệ thống.'}
        </p>

        <div className="help-guides-grid">
          {GUIDES.map((g) => (
            <div key={g.id} className="help-guide-card">
              <div className="help-guide-header">
                <span className="help-guide-icon" aria-hidden="true">{g.icon}</span>
                <h4 className="help-guide-title">{isEn ? g.title_en : g.title_vi}</h4>
              </div>
              <ol className="help-guide-steps">
                {(isEn ? g.steps_en : g.steps_vi).map((step, idx) => (
                  <li key={idx}>{step}</li>
                ))}
              </ol>
            </div>
          ))}
        </div>
      </section>

      <section className="settings-section-group help-section">
        <h3 className="settings-group-heading">
          {isEn ? 'Frequently Asked Questions (FAQ)' : 'Câu hỏi thường gặp (FAQ)'}
        </h3>
        <div className="faq-list">
          {FAQ_ITEMS.map((item, index) => (
            <details key={index} className="faq-details">
              <summary className="faq-summary">
                <span className="faq-q-text">{isEn ? item.q_en : item.q_vi}</span>
              </summary>
              <div className="faq-answer">
                <p style={{ margin: 0, whiteSpace: 'pre-line' }}>{isEn ? item.a_en : item.a_vi}</p>
              </div>
            </details>
          ))}
        </div>
      </section>
    </>
  );
}
