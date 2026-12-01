import { Navigate } from 'react-router-dom';
import { useAuthContext } from '../../context/AuthContext.jsx';
import { useMyDevices } from '../../context/MyDevicesContext.jsx';
import { isPreviewMode } from '../../services/authService.js';

export default function PrivacyOwnerRoute({ children }) {
  const { currentUser } = useAuthContext();
  const { devices, resolvedUserId, error, refreshDevices } = useMyDevices();

  if (isPreviewMode()) return children;

  if (resolvedUserId !== currentUser?.id) {
    return <div role="status" className="auth-loading-screen">Đang kiểm tra quyền thiết bị...</div>;
  }

  if (error) {
    return (
      <div role="alert" className="auth-error-screen">
        <div className="auth-error-card">
          <p>Không thể kiểm tra quyền thiết bị.</p>
          <button type="button" className="btn btn-primary" onClick={refreshDevices}>Thử lại</button>
        </div>
      </div>
    );
  }

  const hasOwned = (devices || []).some((d) => d.access === 'owner');
  if (!hasOwned) {
    return <Navigate to="/overview" replace />;
  }

  return children;
}

export { PrivacyOwnerRoute };
