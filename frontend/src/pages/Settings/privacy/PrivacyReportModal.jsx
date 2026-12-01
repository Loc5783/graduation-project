import { Line } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Tooltip,
  Legend
} from 'chart.js';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Tooltip, Legend);

export default function PrivacyReportModal({ report, lang, copy, onClose }) {
  if (!report) return null;

  return (
    <div className="privacy-report-wrap" style={{ marginTop: '1.25rem' }}>
      <div className="privacy-print-sheet" style={{ background: '#fff', color: '#17251f', padding: '1.25rem', border: '1px solid #bccbc4', borderRadius: '8px' }}>
        <h2>{copy.report}</h2>
        <p>{copy.generated}: {new Date(report.generatedAt).toLocaleString(lang)}</p>
        <dl>
          {[
            [copy.name, report.profile.name],
            [copy.email, report.profile.email],
            [copy.role, report.profile.role],
            [copy.owned, (report.devices || []).map((device) => device.name).join(', ') || '—'],
            [copy.retention, report.retentionDays],
            [copy.notifications, report.notificationCount],
            [copy.sessions, report.activeSessionCount]
          ].map(([label, value]) => (
            <div key={label}>
              <dt style={{ fontWeight: 600 }}>{label}</dt>
              <dd style={{ margin: '0 0 0.5rem' }}>{value}</dd>
            </div>
          ))}
        </dl>

        <h3>{lang === 'en' ? 'Devices and collected data' : 'Thiết bị và dữ liệu thu thập'}</h3>
        {report.devices?.length ? (
          report.devices.map((device) => (
            <div key={device.id} className="privacy-report-device" style={{ marginBottom: '0.75rem' }}>
              <strong>{device.name}</strong> · {device.collectionEnabled ? (lang === 'en' ? 'Collection on' : 'Đang thu thập') : (lang === 'en' ? 'Collection off' : 'Đã tắt thu thập')}
              <p style={{ margin: '0.2rem 0' }}>{lang === 'en' ? 'Data types' : 'Loại dữ liệu'}: {device.collectedFields.join(', ') || '—'}</p>
              <p style={{ margin: '0.2rem 0' }}>{lang === 'en' ? 'Shared viewers' : 'Người được chia sẻ'}: {device.viewerCount}</p>
            </div>
          ))
        ) : (
          <p>{lang === 'en' ? 'No owned devices.' : 'Chưa sở hữu thiết bị.'}</p>
        )}

        <h3>{lang === 'en' ? 'Shared data reads in the last 14 days' : 'Lượt đọc dữ liệu được chia sẻ trong 14 ngày'}</h3>
        <div className="privacy-sharing-chart" style={{ height: '180px', marginBottom: '1rem' }}>
          <Line
            data={{
              labels: (report.sharingTimeline || []).map((row) => row.date.slice(5)),
              datasets: [
                {
                  label: lang === 'en' ? 'Viewer reads' : 'Lượt người xem',
                  data: (report.sharingTimeline || []).map((row) => row.count),
                  borderColor: '#047857',
                  backgroundColor: '#047857',
                  tension: 0.25
                }
              ]
            }}
            options={{
              responsive: true,
              maintainAspectRatio: false,
              plugins: { legend: { display: false } },
              scales: { y: { beginAtZero: true, ticks: { precision: 0 } } }
            }}
          />
        </div>

        <h3>{lang === 'en' ? 'Recent access and permission changes' : 'Truy cập và thay đổi quyền gần đây'}</h3>
        {report.recentAccess?.length ? (
          <table className="privacy-report-table" style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr>
                <th>{lang === 'en' ? 'Time' : 'Thời gian'}</th>
                <th>{lang === 'en' ? 'Device' : 'Thiết bị'}</th>
                <th>{lang === 'en' ? 'Actor' : 'Người thực hiện'}</th>
                <th>{lang === 'en' ? 'Action' : 'Hành động'}</th>
              </tr>
            </thead>
            <tbody>
              {report.recentAccess.map((entry, index) => (
                <tr key={`${entry.at}-${index}`}>
                  <td>{new Date(entry.at).toLocaleString(lang)}</td>
                  <td>{entry.deviceId}</td>
                  <td>{entry.actor}</td>
                  <td>{entry.action}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p>{lang === 'en' ? 'No access recorded.' : 'Chưa ghi nhận lượt truy cập.'}</p>
        )}
      </div>

      <div style={{ display: 'flex', gap: '0.75rem', marginTop: '0.75rem' }}>
        <button type="button" className="btn btn-primary" onClick={() => window.print()}>
          {copy.print}
        </button>
        <button type="button" className="btn btn-outline" onClick={onClose}>
          {copy.close}
        </button>
      </div>
      <style>{'@media print { body * { visibility: hidden !important; } .privacy-print-sheet, .privacy-print-sheet * { visibility: visible !important; } .privacy-print-sheet { position: absolute; left: 0; top: 0; width: 100%; border: 0 !important; } .privacy-report-table { font-size: 10px; } }'}</style>
    </div>
  );
}
