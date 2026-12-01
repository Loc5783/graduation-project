import { Navigate, useLocation } from 'react-router-dom';
import { useAuthContext } from '../../context/AuthContext.jsx';
import { useLanguage, getErrorMessage } from '../../context/LanguageContext.jsx';
import { isPreviewMode } from '../../services/authService.js';

export function ProtectedRoute({ children }) {
  const { isAuthenticated, isCheckingSession, sessionError, retryCheckSession } = useAuthContext();
  const { t } = useLanguage();
  const location = useLocation();

  if (isCheckingSession) {
    return (
      <div className="auth-loading-screen" role="status" aria-live="polite">
        <div className="auth-spinner" aria-hidden="true"></div>
        <p>{t('session_checking')}</p>
      </div>
    );
  }

  if (sessionError && !isAuthenticated && !isPreviewMode()) {
    return (
      <div className="auth-error-screen" role="alert">
        <div className="auth-error-card">
          <span className="auth-error-icon" aria-hidden="true">⚠️</span>
          <h2>{t('session_error_title')}</h2>
          <p>{getErrorMessage(sessionError, t)}</p>
          <button
            type="button"
            className="btn btn-primary"
            onClick={retryCheckSession}
          >
            {t('btn_retry')}
          </button>
        </div>
      </div>
    );
  }

  if (!isAuthenticated && !isPreviewMode()) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return children;
}

export function PublicAuthRoute({ children }) {
  const { isAuthenticated, isCheckingSession } = useAuthContext();
  const { t } = useLanguage();

  if (isCheckingSession) {
    return (
      <div className="auth-loading-screen" role="status" aria-live="polite">
        <div className="auth-spinner" aria-hidden="true"></div>
        <p>{t('session_loading')}</p>
      </div>
    );
  }

  if (isAuthenticated) {
    return <Navigate to="/overview" replace />;
  }

  return children;
}
