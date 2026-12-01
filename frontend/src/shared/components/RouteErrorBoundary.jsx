import { Component } from 'react';
import { safeGetItem } from '../../utils/safeStorage.js';
import { STORAGE_KEY_LANG } from '../../context/LanguageContext.jsx';

/**
 * Error Boundary bảo vệ các tuyến giao diện, tránh sập trắng trang khi 1 component con gặp lỗi runtime.
 */
export default class RouteErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidUpdate(prevProps) {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false, error: null });
    }
  }

  componentDidCatch(error, info) {
    if (typeof this.props.onError === 'function') {
      this.props.onError(error, info);
    } else {
      console.error('[RouteErrorBoundary] Lỗi hiển thị giao diện:', error);
    }
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null });
    if (typeof this.props.onReset === 'function') {
      this.props.onReset();
    }
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const lang = safeGetItem('local', STORAGE_KEY_LANG) === 'en' ? 'en' : 'vi';
    const isEn = lang === 'en';

    return (
      <div className="auth-error-screen" role="alert">
        <div className="auth-error-card">
          <span className="auth-error-icon" aria-hidden="true">⚠️</span>
          <h2>{isEn ? 'Something went wrong in this view' : 'Đã xảy ra sự cố khi hiển thị màn hình này'}</h2>
          <p>
            {isEn
              ? 'You can retry rendering this section or return to Overview.'
              : 'Bạn có thể thử tải lại khu vực này hoặc quay lại trang Tổng quan.'}
          </p>
          <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center', flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-primary" onClick={this.handleReset}>
              {isEn ? 'Try Again' : 'Thử lại'}
            </button>
            <a href="/overview" className="btn btn-outline">
              {isEn ? 'Back to Overview' : 'Về Tổng quan'}
            </a>
          </div>
        </div>
      </div>
    );
  }
}
