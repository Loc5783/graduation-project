import { useCallback, useEffect, useState } from 'react';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { getAccountActivityService } from '../../services/accountService.js';
import { getDeviceActivity } from '../../services/myDeviceService.js';
import './ActivityLogPanel.css';

const LABELS = {
  REGISTER: ['Đăng ký tài khoản', 'Account registered'],
  LOGIN_SUCCESS: ['Đăng nhập thành công', 'Signed in'],
  LOGIN_FAILED: ['Đăng nhập thất bại', 'Sign-in failed'],
  DEVICE_SHARED: ['Đã chia sẻ quyền xem', 'View access shared'],
  DEVICE_SHARE_REVOKED: ['Đã thu hồi quyền xem', 'View access revoked'],
  SHARED_VIEWER_LOGIN: ['Người được chia sẻ đã đăng nhập', 'Shared viewer signed in'],
  SHARED_DEVICE_VIEW: ['Người được chia sẻ đã mở thiết bị', 'Shared viewer opened device'],
  DEVICE_DATA_READ: ['Đã đọc dữ liệu thiết bị', 'Device data read'],
  DEVICE_COLLECTION_CHANGED: ['Đã đổi quyền thu thập', 'Data collection changed'],
  UNUSUAL_DATA_ACCESS: ['Truy cập dữ liệu bị từ chối', 'Denied device data access'],
  LOGOUT: ['Đăng xuất', 'Signed out'],
  PASSWORD_CHANGED: ['Đổi mật khẩu', 'Password changed'],
  SESSION_REVOKED: ['Thu hồi phiên làm việc', 'Session revoked'],
  HOUSE_MODE_CHANGED: ['Đổi chế độ nhà', 'House mode changed'],
  DEVICE_MAINTENANCE_CREATED: ['Tạo nhật ký bảo trì', 'Maintenance log created'],
  DEVICE_MAINTENANCE_RESOLVED: ['Hoàn tất bảo trì', 'Maintenance completed']
};

export default function ActivityLogPanel({ deviceId, autoLoad = false }) {
  const { lang } = useLanguage();
  const en = lang === 'en';
  const [opened, setOpened] = useState(false);
  const [items, setItems] = useState([]);
  const [visibleCount, setVisibleCount] = useState(10);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(false);
    try {
      const response = deviceId ? await getDeviceActivity(deviceId) : await getAccountActivityService();
      if (!response?.success || !Array.isArray(response.data?.items)) throw new Error('LOAD_FAILED');
      setItems(response.data.items);
      setVisibleCount(10);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, [deviceId]);

  useEffect(() => {
    if (autoLoad) {
      setOpened(true);
      void load();
    }
  }, [autoLoad, load]);

  const displayedItems = items.slice(0, visibleCount);
  const hasMore = items.length > visibleCount;

  return (
    <section className="activity-log-panel">
      <div className="activity-log-header">
        <div>
          <h3>{deviceId ? (en ? 'Device activity' : 'Nhật ký thiết bị') : (en ? 'Account activity' : 'Nhật ký hoạt động tài khoản')}</h3>
          <p>
            {deviceId
              ? (en ? 'Sharing and read-only access records for this device.' : 'Lịch sử chia sẻ và truy cập chỉ xem của thiết bị này.')
              : (en ? 'Registration, sign-ins, security actions and settings changes.' : 'Lịch sử đăng ký, đăng nhập, bảo mật và thay đổi cấu hình tài khoản của bạn.')}
          </p>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            disabled={loading}
            onClick={() => {
              if (!opened) setOpened(true);
              void load();
            }}
          >
            {loading ? (en ? 'Loading…' : 'Đang tải…') : opened ? (en ? 'Refresh' : 'Làm mới') : (en ? 'View activity' : 'Xem nhật ký')}
          </button>
        </div>
      </div>

      {opened && (
        <div role="status" aria-live="polite" className="activity-log-body">
          {error && (
            <div className="activity-log-error">
              <span>⚠️ {en ? 'Could not load activity. Please try again.' : 'Không tải được nhật ký hoạt động. Vui lòng thử lại.'}</span>
              <button
                type="button"
                className="btn btn-outline btn-xs"
                onClick={load}
                style={{ marginLeft: '0.5rem' }}
              >
                {en ? 'Retry' : 'Thử lại'}
              </button>
            </div>
          )}

          {!loading && !error && (
            items.length === 0 ? (
              <div className="activity-empty-state">
                <span className="activity-empty-icon" aria-hidden="true">📜</span>
                <p className="activity-log-empty">
                  {en ? 'No activity recorded yet for this account.' : 'Chưa có hoạt động nào được ghi nhận cho tài khoản này.'}
                </p>
              </div>
            ) : (
              <>
                <ol className="activity-log-list">
                  {displayedItems.map((item) => {
                    const isFailed = item.status === 'FAILED' || item.action === 'LOGIN_FAILED' || item.action === 'UNUSUAL_DATA_ACCESS';
                    const actionLabel = LABELS[item.action]?.[en ? 1 : 0] || item.action;

                    return (
                      <li key={item.id} className={`activity-log-row ${isFailed ? 'row-failed' : 'row-success'}`}>
                        <div className="activity-main-info">
                          <div className="activity-title-line">
                            <strong>{actionLabel}</strong>
                            <span className={`activity-status-pill ${isFailed ? 'status-pill-failed' : 'status-pill-success'}`}>
                              {isFailed ? (en ? 'Failed' : 'Thất bại') : (en ? 'Success' : 'Thành công')}
                            </span>
                          </div>

                          <div className="activity-metadata-line">
                            {deviceId && (
                              <span className="activity-log-actor">
                                👤 {item.action === 'DEVICE_SHARED' || item.action === 'DEVICE_SHARE_REVOKED'
                                  ? (item.subject?.name || item.subject?.email || 'Người xem')
                                  : (item.actor?.name || item.actor?.email || 'Chủ sở hữu')}
                              </span>
                            )}
                            <span className="activity-log-meta-tag">
                              💻 {item.deviceLabel || (en ? 'Web Browser' : 'Trình duyệt Web')}
                              {item.browserLabel ? ` (${item.browserLabel})` : ''}
                            </span>
                            <span className="activity-log-meta-tag activity-ip-tag" title="Địa chỉ IP đã được che bớt để bảo vệ riêng tư">
                              🌐 {item.ipMasked || '192.168.1.***'}
                            </span>
                            {item.detail && (
                              <span className="activity-log-meta-tag">
                                ⚙️ {item.detail === 'enabled' ? (en ? 'Enabled' : 'Đã bật')
                                  : item.detail === 'disabled' ? (en ? 'Disabled' : 'Đã tắt')
                                  : item.detail}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="activity-time-wrap">
                          <time dateTime={item.createdAt}>
                            {new Date(item.createdAt).toLocaleString(en ? 'en-US' : 'vi-VN')}
                          </time>
                        </div>
                      </li>
                    );
                  })}
                </ol>

                {hasMore && (
                  <div className="activity-pagination-bar">
                    <button
                      type="button"
                      className="btn btn-outline btn-sm btn-load-more"
                      onClick={() => setVisibleCount((prev) => prev + 10)}
                    >
                      {en ? `Show more (${items.length - visibleCount} remaining)` : `Xem thêm (${items.length - visibleCount} hoạt động khác)`}
                    </button>
                  </div>
                )}
              </>
            )
          )}
        </div>
      )}
    </section>
  );
}
