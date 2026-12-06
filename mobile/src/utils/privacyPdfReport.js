import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { File, Paths } from 'expo-file-system';

const DEVICE_LABELS = {
  'smart-bin': 'Thùng rác thông minh',
  'smart-door-lock': 'Khóa cửa thông minh',
  'environment-sensor': 'Bếp thông minh',
  'window-sensor': 'Cửa sổ thông minh',
  'smart-speaker': 'Trợ lí AI Jack',
  'ai-nha': 'Trợ lí AI Jack',
  lights: 'Đèn 5 khu vực',
  fan: 'Bếp thông minh'
};

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatDate(val) {
  if (!val) return '--';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return escapeHtml(val);
  return d.toLocaleString('vi-VN');
}

function renderTable(headers, rows, emptyText = 'Không có dữ liệu trong khoảng thời gian này.') {
  if (!Array.isArray(rows) || rows.length === 0) {
    return `<p class="empty">${escapeHtml(emptyText)}</p>`;
  }
  return `
    <table>
      <thead>
        <tr>${headers.map((h) => `<th>${escapeHtml(h)}</th>`).join('')}</tr>
      </thead>
      <tbody>
        ${rows.map((row) => `<tr>${row.map((cell) => `<td>${escapeHtml(cell)}</td>`).join('')}</tr>`).join('')}
      </tbody>
    </table>
  `;
}

export function buildPrivacyA4Html(report) {
  const title = report?.title || 'BÁO CÁO MINH BẠCH VÀ QUYỀN RIÊNG TƯ DỮ LIỆU';
  const author = report?.author || 'Người dùng SmartHome Privacy';
  const generatedAt = formatDate(report?.generatedAt || new Date().toISOString());
  const since = formatDate(report?.timeRange?.since);
  const until = formatDate(report?.timeRange?.until);
  const data = report?.exportData || {};
  const summary = report?.summary || {};

  const devices = (Array.isArray(data.devices) ? data.devices : [])
    .filter((d) => d.id !== 'smart-plug');
  const alerts = Array.isArray(data.alerts) ? data.alerts : [];
  const security = Array.isArray(data.security) ? data.security : [];
  const sharing = Array.isArray(data.sharing) ? data.sharing : [];
  const telemetry = Array.isArray(data.telemetry) ? data.telemetry : [];

  const profileHtml = data.profile
    ? renderTable(
      ['Thông tin', 'Giá trị'],
      [
        ['Họ tên', data.profile.name || '--'],
        ['Email', data.profile.email || '--'],
        ['Vai trò', data.profile.role || '--'],
        ['Lưu giữ thông báo', `${data.profile.retentionDays ?? 30} ngày`],
        ['Ngày tạo tài khoản', formatDate(data.profile.createdAt)]
      ]
    )
    : '<p class="empty">Không chọn xuất nhóm Hồ sơ tài khoản.</p>';

  const devicesHtml = renderTable(
    ['Mã thiết bị', 'Tên thiết bị', 'Vai trò', 'Thu thập', 'Ngày ghép nối'],
    devices.map((d) => [
      d.code || d.id || '--',
      DEVICE_LABELS[d.id] || d.customName || d.name || d.id || '--',
      d.role === 'owner' ? 'Chủ sở hữu' : 'Được chia sẻ',
      d.collectionEnabled === false ? 'Tạm dừng' : 'Đang bật',
      formatDate(d.claimedAt)
    ])
  );

  const alertsHtml = renderTable(
    ['Thời gian', 'Mức độ', 'Nội dung'],
    alerts.slice(0, 50).map((a) => [
      formatDate(a.createdAt || a.timestamp),
      a.severity || a.type || '--',
      a.title || a.message || '--'
    ])
  );

  const securityHtml = renderTable(
    ['Thời gian', 'Sự kiện', 'Chi tiết'],
    security.slice(0, 50).map((s) => [
      formatDate(s.createdAt || s.timestamp),
      s.event || s.action || '--',
      s.ip || s.userAgent || s.detail || '--'
    ])
  );

  const sharingHtml = renderTable(
    ['Thiết bị', 'Người được chia sẻ', 'Quyền'],
    sharing.slice(0, 50).map((sh) => [
      DEVICE_LABELS[sh.deviceId] || sh.deviceId || '--',
      sh.sharedWithEmail || sh.email || '--',
      sh.role || 'Chỉ xem'
    ])
  );

  const telemetryHtml = renderTable(
    ['Thời gian', 'Thiết bị', 'Tóm tắt chỉ số'],
    telemetry.slice(0, 60).map((t) => {
      const vals = t.data && typeof t.data === 'object'
        ? Object.entries(t.data).slice(0, 4).map(([k, v]) => `${k}: ${v}`).join(', ')
        : '--';
      return [
        formatDate(t.observedAt || t.createdAt),
        DEVICE_LABELS[t.deviceId] || t.deviceId || '--',
        vals
      ];
    })
  );

  return `
    <!DOCTYPE html>
    <html lang="vi">
    <head>
      <meta charset="utf-8" />
      <style>
        @page { size: A4 portrait; margin: 16mm 14mm; }
        body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #0f172a; font-size: 11px; line-height: 1.45; margin: 0; }
        .header { border-bottom: 2px solid #0f766e; padding-bottom: 10px; margin-bottom: 14px; }
        .brand { color: #0f766e; font-size: 12px; font-weight: 700; letter-spacing: 0.5px; text-transform: uppercase; }
        h1 { font-size: 17px; margin: 4px 0 6px; color: #0f172a; }
        .meta { color: #475569; font-size: 10.5px; }
        .summary-grid { display: flex; flex-wrap: wrap; gap: 8px; margin: 12px 0 16px; }
        .stat-box { flex: 1; min-width: 90px; border: 1px solid #cbd5e1; border-radius: 6px; padding: 8px; background: #f8fafc; }
        .stat-val { font-size: 15px; font-weight: 700; color: #0f766e; }
        .stat-lbl { font-size: 10px; color: #64748b; }
        h2 { font-size: 13px; color: #0f766e; border-left: 3px solid #0f766e; padding-left: 8px; margin: 14px 0 6px; page-break-after: avoid; }
        table { width: 100%; border-collapse: collapse; margin-bottom: 10px; font-size: 10px; }
        th, td { border: 1px solid #cbd5e1; padding: 5px 6px; text-align: left; vertical-align: top; word-break: break-word; }
        th { background: #f1f5f9; font-weight: 700; color: #1e293b; }
        tr { page-break-inside: avoid; }
        .empty { color: #64748b; font-style: italic; margin: 4px 0 10px; }
        .note { font-size: 9.5px; color: #64748b; margin-top: 2px; }
        .footer { margin-top: 16px; padding-top: 8px; border-top: 1px solid #cbd5e1; font-size: 10px; color: #475569; }
      </style>
    </head>
    <body>
      <div class="header">
        <div class="brand">SmartHome Privacy · Báo cáo khổ A4</div>
        <h1>${escapeHtml(title)}</h1>
        <div class="meta">
          Tài khoản: <strong>${escapeHtml(author)}</strong> &nbsp;|&nbsp;
          Ngày xuất: <strong>${escapeHtml(generatedAt)}</strong><br/>
          Khoảng thời gian: ${escapeHtml(since)} – ${escapeHtml(until)}
        </div>
      </div>

      <div class="summary-grid">
        <div class="stat-box"><div class="stat-val">${summary.devicesCount ?? devices.length}</div><div class="stat-lbl">Thiết bị</div></div>
        <div class="stat-box"><div class="stat-val">${summary.telemetryCount ?? telemetry.length}</div><div class="stat-lbl">Bản ghi đo</div></div>
        <div class="stat-box"><div class="stat-val">${summary.alertsCount ?? alerts.length}</div><div class="stat-lbl">Cảnh báo</div></div>
        <div class="stat-box"><div class="stat-val">${summary.securityCount ?? security.length}</div><div class="stat-lbl">Bảo mật</div></div>
        <div class="stat-box"><div class="stat-val">${summary.sharingCount ?? sharing.length}</div><div class="stat-lbl">Chia sẻ</div></div>
      </div>

      <h2>1. Hồ sơ tài khoản</h2>
      ${profileHtml}

      <h2>2. Danh sách thiết bị</h2>
      ${devicesHtml}

      <h2>3. Lịch sử cảnh báo (${alerts.length})</h2>
      ${alertsHtml}
      ${alerts.length > 50 ? `<p class="note">* Hiển thị 50/${alerts.length} bản ghi gần nhất trên bản in A4.</p>` : ''}

      <h2>4. Nhật ký bảo mật (${security.length})</h2>
      ${securityHtml}
      ${security.length > 50 ? `<p class="note">* Hiển thị 50/${security.length} bản ghi gần nhất trên bản in A4.</p>` : ''}

      <h2>5. Quyền chia sẻ (${sharing.length})</h2>
      ${sharingHtml}

      <h2>6. Mẫu dữ liệu viễn trắc (${telemetry.length})</h2>
      ${telemetryHtml}
      ${telemetry.length > 60 ? `<p class="note">* Hiển thị 60/${telemetry.length} bản ghi gần nhất trên bản in A4.</p>` : ''}

      <div class="footer">
        Cam kết bảo mật: Mật khẩu, mã ghép nối bí mật, token phiên và cookie nhạy cảm đã được loại bỏ tự động trước khi xuất tệp.
      </div>
    </body>
    </html>
  `;
}

export async function generateAndShareA4Pdf(reportPayload) {
  const html = buildPrivacyA4Html(reportPayload);
  await Print.printAsync({ html });
}

export async function saveAndShareTextExport(content, filename, mimeType) {
  const file = new File(Paths.cache, filename);
  file.write(content);
  const canShare = await Sharing.isAvailableAsync();
  if (canShare) {
    await Sharing.shareAsync(file.uri, {
      mimeType,
      dialogTitle: `Lưu hoặc chia sẻ ${filename}`
    });
  }
  return file.uri;
}
