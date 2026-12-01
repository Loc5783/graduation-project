import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { LanguageProvider } from '../context/LanguageContext.jsx';
import DailyBriefingCard from '../shared/components/DailyBriefingCard.jsx';
import HouseModeSelector from '../shared/components/HouseModeSelector.jsx';
import LiveDevicePanel from '../shared/components/LiveDevicePanel.jsx';
import { LiveDeviceContext } from '../context/LiveDeviceContext.jsx';
import DevicePrivacyCard from '../shared/components/DevicePrivacyCard.jsx';
import AlertGuidanceModal from '../shared/components/AlertGuidanceModal.jsx';
import MaintenanceLogPanel from '../shared/components/MaintenanceLogPanel.jsx';
import AiAnomalyCard from '../shared/components/AiAnomalyCard.jsx';
import * as humanCentricService from '../services/humanCentricService.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

describe('Human-Centric Frontend Components', () => {
  let container = null;
  let root = null;

  beforeEach(() => {
    vi.restoreAllMocks();
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    if (root) {
      act(() => {
        root.unmount();
      });
    }
    if (container && container.parentNode) {
      container.parentNode.removeChild(container);
    }
    container = null;
    root = null;
  });

  // 1. DailyBriefingCard
  it('1. DailyBriefingCard hiển thị bản tin tóm tắt và danh sách highlights', async () => {
    vi.spyOn(humanCentricService, 'getDailyBriefing').mockResolvedValue({
      success: true,
      data: {
        hasDevices: true,
        summary: 'Hôm nay ghi nhận 1 sự kiện đáng chú ý; 1/1 thiết bị đang trực tuyến.',
        enSummary: 'Today recorded 1 notable event.',
        highlights: [
          {
            id: 'h1',
            severity: 'urgent',
            sourceDevice: 'environment-sensor',
            deviceName: 'Cảm biến môi trường',
            text: 'Cảm biến gas chạm ngưỡng cảnh báo (1980 ADC thô).',
            enText: 'Gas warning',
            timestamp: new Date().toISOString(),
            rawEvidence: { gasRaw: 1980 }
          }
        ],
        deviceStats: { total: 1, online: 1, offline: 0, stale: 0 },
        isSnapshotOnly: false,
        historyNote: 'Dựa trên lịch sử quan sát 24 giờ qua.',
        enHistoryNote: 'Based on 24-hour observation history.'
      }
    });

    await act(async () => {
      root.render(
        <LanguageProvider>
          <DailyBriefingCard />
        </LanguageProvider>
      );
    });

    expect(container.textContent).toContain('Hôm nay ở nhà');
    expect(container.textContent).toContain('1980 ADC thô');
    expect(container.textContent).toContain('1 Trực tuyến');
  });

  // 2. HouseModeSelector
  it('2. HouseModeSelector chuyển chế độ và rollback khi server báo lỗi', async () => {
    vi.spyOn(humanCentricService, 'getHouseMode').mockResolvedValue({
      success: true,
      data: {
        currentMode: 'HOME',
        name: 'Ở nhà',
        impact: 'Cảm biến cửa không hú còi khi đi lại.',
        canChange: true
      }
    });

    const updateSpy = vi.spyOn(humanCentricService, 'updateHouseMode').mockResolvedValue({
      success: false,
      message: 'Người chỉ xem không được đổi chế độ.'
    });

    await act(async () => {
      root.render(
        <LanguageProvider>
          <HouseModeSelector />
        </LanguageProvider>
      );
    });

    expect(container.textContent).toContain('Chế độ sinh hoạt');

    const buttons = container.querySelectorAll('.mode-btn');
    const awayBtn = Array.from(buttons).find((b) => b.textContent.includes('Đi vắng'));
    expect(awayBtn).toBeDefined();

    await act(async () => {
      awayBtn.click();
    });

    expect(updateSpy).toHaveBeenCalledWith('AWAY');
    expect(container.textContent).toContain('Người chỉ xem không được đổi chế độ.');
  });

  it('giữ chế độ chưa xác định khi lỗi mạng và cho phép tải lại ở quyền chỉ xem', async () => {
    vi.spyOn(humanCentricService, 'getHouseMode')
      .mockResolvedValueOnce({ success: false })
      .mockResolvedValueOnce({ success: true, data: { currentMode: 'AWAY', canChange: false } });
    await act(async () => root.render(<LanguageProvider><HouseModeSelector /></LanguageProvider>));
    expect(container.querySelector('[role="radio"]')).toBeNull();
    await act(async () => container.querySelector('button').click());
    expect(container.querySelector('[aria-checked="true"]').textContent).toContain('Đi vắng');
    expect([...container.querySelectorAll('[role="radio"]')].every(button => button.disabled)).toBe(true);
  });

  it.each([
    ['smart-plug', { overload: false }, true, null],
    ['smart-plug', { overload: true }, true, 'power_overload'],
    ['environment-sensor', { alertLevel: 2, alertLevelText: 'DANGER' }, true, 'gas_danger'],
    ['environment-sensor', { alertLevel: 3 }, false, 'device_offline'],
    ['smart-speaker', {}, true, null]
  ])('hướng dẫn dựa trên số đo của %s (%j, fresh=%s)', async (id, data, fresh, guide) => {
    const getGuide = vi.spyOn(humanCentricService, 'getAlertGuidance').mockResolvedValue({ success: false });
    vi.spyOn(humanCentricService, 'getEmergencyContacts').mockResolvedValue({ success: false });
    await act(async () => root.render(
      <LanguageProvider>
        <LiveDeviceContext.Provider value={{ devices: [{ id, data, fresh }], error: false, loading: false }}>
          <LiveDevicePanel deviceId={id} />
        </LiveDeviceContext.Provider>
      </LanguageProvider>
    ));
    const button = container.querySelector('.btn-live-guidance');
    if (guide) {
      await act(async () => button.click());
      expect(getGuide).toHaveBeenCalledWith(guide, id);
    } else {
      expect(button).toBeNull();
      expect(getGuide).not.toHaveBeenCalled();
    }
  });

  // 3. DevicePrivacyCard
  it('3. DevicePrivacyCard hiển thị minh bạch cảm biến thật, những gì không thu thập và lưu giữ', async () => {
    vi.spyOn(humanCentricService, 'getDevicePrivacySummary').mockResolvedValue({
      success: true,
      data: {
        deviceId: 'environment-sensor',
        access: 'owner',
        collectedData: [
          { key: 'temperature', label: 'Nhiệt độ (°C)', hardwareType: 'DHT11', description: 'Nhiệt độ không khí.' },
          { key: 'gasRaw', label: 'Khí gas (ADC thô)', hardwareType: 'MQ-2', description: 'Chỉ số điện áp thô.' }
        ],
        notCollected: [
          'Hình ảnh hoặc video (Không có camera trên thiết bị)',
          'Âm thanh nghe lén hoặc ghi âm liên tục'
        ],
        viewers: [],
        retentionPolicy: {
          telemetryHistory: { days: 30, description: 'Lưu trữ tối đa 30 ngày trong bảng dữ liệu hệ thống.' },
          notifications: { days: 30, description: 'Hộp thư thông báo lưu 30 ngày.' },
          gatewayCache: { seconds: 15, description: 'RAM Gateway dưới 15 giây.' }
        }
      }
    });

    await act(async () => {
      root.render(
        <LanguageProvider>
          <DevicePrivacyCard deviceId="environment-sensor" />
        </LanguageProvider>
      );
    });

    expect(container.textContent).toContain('Bảng Quyền Riêng Tư Minh Bạch');
    expect(container.textContent).toContain('Khí gas (ADC thô)');
    expect(container.textContent).toContain('Không có camera trên thiết bị');
    expect(container.textContent).toContain('Lưu trữ tối đa 30 ngày trong bảng dữ liệu hệ thống.');
  });

  // 4. AlertGuidanceModal
  it('4. AlertGuidanceModal hiển thị các bước ưu tiên cẩn trọng và nút gọi khẩn cấp', async () => {
    vi.spyOn(humanCentricService, 'getAlertGuidance').mockResolvedValue({
      success: true,
      data: {
        title: 'Xử lý Khẩn cấp: Cảm biến Gas vượt ngưỡng Nguy hiểm',
        severity: 'urgent',
        situation: 'Tín hiệu điện áp thô vượt ngưỡng nguy hiểm.',
        prioritySteps: [
          { step: 1, text: 'TUYỆT ĐỐI KHÔNG bật/tắt công tắc điện hoặc quẹt lửa.' },
          { step: 2, text: 'Khóa ngay van bình gas chính.' }
        ],
        whenToSeekHelp: 'Gọi ngay 114 nếu ngửi thấy mùi gas nồng nặc.',
        disclaimer: 'Cảm biến MQ-2 trả về ADC thô.',
        freshness: 'Trực tuyến (< 15 giây)',
        evidenceTimestamp: new Date().toISOString()
      }
    });

    vi.spyOn(humanCentricService, 'getEmergencyContacts').mockResolvedValue({
      success: true,
      data: {
        contacts: [
          { _id: 'c1', name: 'Bác Bảo Vệ', phone: '0987654321', role: 'SECURITY' }
        ]
      }
    });

    const onClose = vi.fn();
    await act(async () => {
      root.render(
        <LanguageProvider>
          <AlertGuidanceModal alertType="gas_danger" deviceId="environment-sensor" onClose={onClose} />
        </LanguageProvider>
      );
    });

    expect(container.textContent).toContain('Tôi cần làm gì?');
    expect(container.textContent).toContain('TUYỆT ĐỐI KHÔNG bật/tắt công tắc điện hoặc quẹt lửa.');
    expect(container.textContent).toContain('Khóa ngay van bình gas chính.');

    const callLink = container.querySelector('a.btn-call-phone');
    expect(callLink).not.toBeNull();
    expect(callLink.getAttribute('href')).toBe('tel:0987654321');
  });

  // 5. MaintenanceLogPanel
  it('5. MaintenanceLogPanel hiển thị danh sách lượt bảo trì và cho phép chủ sở hữu đánh giá', async () => {
    vi.spyOn(humanCentricService, 'getMaintenanceRecords').mockResolvedValue({
      success: true,
      data: {
        deviceId: 'smart-bin',
        isOwner: true,
        records: [
          {
            id: 'rec-1',
            technicianName: 'Thợ Kỹ Thuật',
            technicianEmail: 'tech@example.com',
            issueDescription: 'Kẹt nắp servo',
            status: 'COMPLETED',
            expiresAt: new Date(Date.now() + 3600000).toISOString(),
            ownerResolved: null,
            createdAt: new Date().toISOString()
          }
        ]
      }
    });

    await act(async () => {
      root.render(
        <LanguageProvider>
          <MaintenanceLogPanel deviceId="smart-bin" />
        </LanguageProvider>
      );
    });

    expect(container.textContent).toContain('Sổ Bảo Trì & Sửa Chữa');
    expect(container.textContent).toContain('Thợ Kỹ Thuật');
    expect(container.textContent).toContain('Kẹt nắp servo');
    expect(container.textContent).toContain('Hoàn tất');
    expect(container.textContent).toContain('Đã hết lỗi');
  });

  // 6. AiAnomalyCard
  it('6. AiAnomalyCard hiển thị nhận xét giải thích được và nút phản hồi hữu ích', async () => {
    vi.spyOn(humanCentricService, 'getAiAnomalies').mockResolvedValue({
      success: true,
      data: {
        hasDevices: true,
        hasSufficientData: true,
        message: 'Đã phát hiện 1 dấu hiệu bất thường.',
        realAiActive: false,
        anomalies: [
          {
            id: 'anom-1',
            deviceId: 'smart-plug',
            deviceName: 'Ổ cắm thông minh',
            confidence: 'CAO',
            timeWindow: '24 giờ qua',
            title: 'Mất kết nối chập chờn lặp lại',
            summary: 'Thiết bị bị mất kết nối và kết nối lại 4 lần.',
            evidence: { dropCount: 4 },
            suggestedAction: 'Kiểm tra nguồn điện cắm adapter.',
            userFeedback: null
          }
        ]
      }
    });

    const feedbackSpy = vi.spyOn(humanCentricService, 'submitAnomalyFeedback').mockResolvedValue({
      success: true,
      data: { anomalyId: 'anom-1', feedback: 'HELPFUL' }
    });

    await act(async () => {
      root.render(
        <LanguageProvider>
          <AiAnomalyCard />
        </LanguageProvider>
      );
    });

    expect(container.textContent).toContain('Nhận Xét Bất Thường Có Giải Thích');
    expect(container.textContent).toContain('Mất kết nối chập chờn lặp lại');
    expect(container.textContent).toContain('Kiểm tra nguồn điện cắm adapter.');

    const buttons = container.querySelectorAll('.btn-fb');
    const helpfulBtn = Array.from(buttons).find((b) => b.textContent.includes('Hữu ích'));
    expect(helpfulBtn).toBeDefined();

    await act(async () => {
      helpfulBtn.click();
    });

    expect(feedbackSpy).toHaveBeenCalledWith('anom-1', 'smart-plug', 'HELPFUL');
  });

  // 7. AiAnomalyCard trung thực về engine (không báo AI giả khi realAiActive = false)
  it('7. AiAnomalyCard trung thực: hiển thị "Phân tích quy tắc minh bạch" khi realAiActive = false', async () => {
    vi.spyOn(humanCentricService, 'getAiAnomalies').mockResolvedValue({
      success: true,
      data: {
        hasDevices: true,
        hasSufficientData: true,
        message: 'Hoạt động ổn định.',
        realAiActive: false,
        anomalies: []
      }
    });

    await act(async () => {
      root.render(
        <LanguageProvider>
          <AiAnomalyCard />
        </LanguageProvider>
      );
    });

    expect(container.textContent).toContain('Phân tích quy tắc minh bạch');
    expect(container.textContent).not.toContain('Gemini AI Active');
  });

  // 8. DevicePrivacyCard bảo vệ quyền riêng tư người xem (không lộ email cho viewer)
  it('8. DevicePrivacyCard không hiển thị email người khác cho người chỉ xem (read-only viewer)', async () => {
    vi.spyOn(humanCentricService, 'getDevicePrivacySummary').mockResolvedValue({
      success: true,
      data: {
        deviceId: 'smart-speaker',
        access: 'viewer', // tài khoản chỉ xem
        collectedData: [],
        notCollected: ['Không ghi âm'],
        viewers: [
          { name: 'Chủ nhà', email: 'owner@secret.com', scope: 'Toàn quyền', isSelf: false },
          { name: 'Bạn (Tài khoản hiện tại)', email: 'viewer@my.com', scope: 'Chỉ xem', isSelf: true }
        ],
        retentionPolicy: { telemetryHistory: { days: 30 } }
      }
    });

    await act(async () => {
      root.render(
        <LanguageProvider>
          <DevicePrivacyCard deviceId="smart-speaker" />
        </LanguageProvider>
      );
    });

    expect(container.textContent).toContain('Được chia sẻ (Chỉ xem)');
    expect(container.textContent).toContain('Chủ nhà');
    // Email của người khác KHÔNG được hiển thị
    expect(container.textContent).not.toContain('owner@secret.com');
    // Email của chính mình được hiển thị
    expect(container.textContent).toContain('viewer@my.com');
  });

  // 9. AlertGuidanceModal đóng khi nhấn phím Escape
  it('9. AlertGuidanceModal đóng khi nhấn phím Escape', async () => {
    vi.spyOn(humanCentricService, 'getAlertGuidance').mockResolvedValue({
      success: true,
      data: {
        alertType: 'gas_danger',
        title: 'Khẩn cấp Gas Rò Rỉ',
        situation: 'Phát hiện khí gas nồng độ cao',
        freshness: '1s trước',
        prioritySteps: [{ step: 1, text: 'Mở toang cửa sổ' }]
      }
    });
    vi.spyOn(humanCentricService, 'getEmergencyContacts').mockResolvedValue({
      success: true,
      data: { contacts: [] }
    });

    const handleClose = vi.fn();

    await act(async () => {
      root.render(
        <LanguageProvider>
          <AlertGuidanceModal alertType="gas_danger" deviceId="env-sensor" onClose={handleClose} />
        </LanguageProvider>
      );
    });

    expect(container.textContent).toContain('Khẩn cấp Gas Rò Rỉ');

    // Nhấn phím Escape
    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    });

    expect(handleClose).toHaveBeenCalledTimes(1);
  });

  // 10. DailyBriefingCard thu gọn và mở rộng
  it('10. DailyBriefingCard có thể thu gọn và mở rộng lưu trạng thái', async () => {
    vi.spyOn(humanCentricService, 'getDailyBriefing').mockResolvedValue({
      success: true,
      data: {
        hasDevices: true,
        summary: 'Toàn bộ 3 thiết bị an toàn.',
        enSummary: 'All 3 devices safe.',
        highlights: [],
        deviceStats: { online: 3, stale: 0, offline: 0 }
      }
    });

    await act(async () => {
      root.render(
        <LanguageProvider>
          <DailyBriefingCard />
        </LanguageProvider>
      );
    });

    expect(container.textContent).toContain('Hôm nay ở nhà');
    const collapseBtn = container.querySelector('.briefing-collapse-btn');
    expect(collapseBtn).toBeDefined();

    // Click thu gọn
    await act(async () => {
      collapseBtn.click();
    });

    expect(container.querySelector('.daily-briefing-collapsed')).toBeDefined();
    expect(container.textContent).toContain('Hôm nay ở nhà:');

    // Click mở rộng lại
    const expandBtn = container.querySelector('.btn-briefing-expand');
    await act(async () => {
      expandBtn.click();
    });

    expect(container.querySelector('.daily-briefing-card')).toBeDefined();
  });
});
