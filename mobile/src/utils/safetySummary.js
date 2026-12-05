/**
 * Bộ suy luận trạng thái an toàn tổng hợp (Single Source of Truth)
 * Tuân thủ quy tắc: Tuyệt đối KHÔNG báo SAFE khi Hub mất kết nối,
 * thiết bị offline, thiếu dữ liệu, hoặc dữ liệu quá hạn.
 */

export function deriveSafetySummary({
  hubConnected = false,
  loading = false,
  requestError = null,
  devices = [],
  activeAlerts = [],
  liveData = {}
} = {}) {
  const devList = Array.isArray(devices) ? devices : [];
  const alertsList = Array.isArray(activeAlerts) ? activeAlerts : [];

  const criticalAlerts = alertsList.filter(a => a.severity === 'CRITICAL');
  const warningAlerts = alertsList.filter(a => a.severity === 'WARNING');

  // Đếm số thiết bị online vs offline
  let onlineCount = 0;
  let offlineCount = 0;
  let lastTelemetryTimestamp = null;
  const reasons = [];

  for (const dev of devList) {
    const live = liveData[dev.deviceId] || liveData[dev.id];
    const isFresh = Boolean(live?.fresh);

    if (isFresh && hubConnected) {
      onlineCount++;
    } else {
      offlineCount++;
    }

    if (live?.telemetryAgeSeconds != null) {
      const approxTime = new Date(Date.now() - (live.telemetryAgeSeconds * 1000)).toLocaleTimeString('vi-VN');
      if (!lastTelemetryTimestamp || live.telemetryAgeSeconds < 60) {
        lastTelemetryTimestamp = approxTime;
      }
    }
  }

  const counts = {
    totalDevices: devList.length,
    onlineDevices: onlineCount,
    offlineDevices: offlineCount,
    criticalAlerts: criticalAlerts.length,
    warningAlerts: warningAlerts.length
  };

  // 1. Đang tải dữ liệu ban đầu
  if (loading) {
    return {
      status: 'loading',
      title: 'Đang kiểm tra an ninh...',
      description: 'Đang kết nối tới máy chủ và nạp trạng thái cảm biến mới nhất.',
      severity: 'NEUTRAL',
      counts,
      reasons: ['Hệ thống đang tải dữ liệu ban đầu.'],
      lastTelemetryAt: lastTelemetryTimestamp
    };
  }

  // 2. Hub/Gateway mất kết nối hoặc lỗi request API
  if (!hubConnected || requestError) {
    reasons.push(requestError || 'Ứng dụng đang mất kết nối với Hub điều khiển trung tâm.');
    return {
      status: 'offline',
      title: 'Không thể xác nhận trạng thái an toàn',
      description: 'Ứng dụng đang mất kết nối với Hub. Trạng thái dưới đây có thể là dữ liệu cũ.',
      severity: 'WARNING',
      counts,
      reasons,
      lastTelemetryAt: lastTelemetryTimestamp
    };
  }

  // 3. Có cảnh báo nguy hiểm khẩn cấp (CRITICAL)
  if (criticalAlerts.length > 0) {
    criticalAlerts.forEach(a => reasons.push(a.title || a.message || 'Sự cố khẩn cấp'));
    return {
      status: 'danger',
      title: 'PHÁT HIỆN SỰ CỐ KHẨN CẤP!',
      description: `Có ${criticalAlerts.length} sự cố nguy hiểm cần can thiệp ngay lập tức.`,
      severity: 'CRITICAL',
      counts,
      reasons,
      lastTelemetryAt: lastTelemetryTimestamp
    };
  }

  // 4. Có cảnh báo mức độ chú ý (WARNING)
  if (warningAlerts.length > 0) {
    warningAlerts.forEach(a => reasons.push(a.title || a.message || 'Cảnh báo cần chú ý'));
    return {
      status: 'warning',
      title: 'Cần chú ý an toàn',
      description: `Phát hiện ${warningAlerts.length} thông số cảm biến bất thường cần kiểm tra.`,
      severity: 'WARNING',
      counts,
      reasons,
      lastTelemetryAt: lastTelemetryTimestamp
    };
  }

  // 5. Tài khoản không có thiết bị nào được ghép nối
  if (devList.length === 0) {
    return {
      status: 'unknown',
      title: 'Chưa kết nối thiết bị nào',
      description: 'Vui lòng ghép nối thiết bị trong nhà để hệ thống bắt đầu giám sát an ninh.',
      severity: 'NEUTRAL',
      counts,
      reasons: ['Tài khoản chưa sở hữu hoặc được chia sẻ thiết bị nào.'],
      lastTelemetryAt: null
    };
  }

  // 6. Có thiết bị ngoại tuyến hoặc dữ liệu telemetry đã quá hạn
  if (offlineCount > 0) {
    reasons.push(`Có ${offlineCount}/${devList.length} thiết bị đang mất kết nối hoặc dữ liệu quá hạn.`);
    return {
      status: 'unknown',
      title: 'Chưa thể xác nhận an toàn toàn bộ',
      description: `Có ${offlineCount} thiết bị ngoại tuyến hoặc telemetry quá hạn. Trạng thái không thể kết luận an toàn.`,
      severity: 'NEUTRAL',
      counts,
      reasons,
      lastTelemetryAt: lastTelemetryTimestamp
    };
  }

  // 7. ĐỦ ĐIỀU KIỆN AN TOÀN: Hub online, có thiết bị, 100% thiết bị fresh, 0 alerts
  return {
    status: 'safe',
    title: 'Hệ thống an toàn',
    description: 'Mọi thiết bị kết nối tốt và tất cả thông số cảm biến đều trong ngưỡng an toàn.',
    severity: 'SAFE',
    counts,
    reasons: ['Tất cả cảm biến và thiết bị đều hoạt động ổn định.'],
    lastTelemetryAt: lastTelemetryTimestamp || 'Vừa xong'
  };
}

/**
 * Đánh giá chi tiết trạng thái từng phân hệ an ninh trong nhà
 * Chỉ trả về thông tin cho các phân hệ mà người dùng THỰC SỰ có thiết bị
 */
export function evaluateMonitoredAreas({ devices = [], liveData = {}, hubConnected = false } = {}) {
  const devList = Array.isArray(devices) ? devices : [];
  const ownedOrSharedIds = new Set(devList.map(d => d.deviceId || d.id));

  const areas = [];

  // 1. Khí gas nhà bếp (MQ-2)
  if (ownedOrSharedIds.has('environment-sensor')) {
    const live = liveData['environment-sensor'];
    const isFresh = Boolean(live?.fresh);
    const data = live?.data || {};

    let statusText = 'An toàn';
    let statusColor = '#10b981'; // Xanh lá
    let isAlarm = false;
    let isWarning = false;
    let isOffline = false;

    if (!hubConnected) {
      statusText = 'Mất kết nối';
      statusColor = '#94a3b8';
      isOffline = true;
    } else if (!isFresh || data.gasRaw == null) {
      statusText = live?.data ? 'Dữ liệu cũ' : 'Chưa có dữ liệu';
      statusColor = '#f59e0b';
      isOffline = true;
    } else {
      const gasLevel = data.alertLevel || data.gasAlert;
      if (gasLevel === 'DANGER' || (typeof data.gasRaw === 'number' && data.gasRaw >= 700)) {
        statusText = 'Nguy hiểm!';
        statusColor = '#ef4444';
        isAlarm = true;
      } else if (gasLevel === 'WARNING' || (typeof data.gasRaw === 'number' && data.gasRaw >= 450)) {
        statusText = 'Cảnh báo';
        statusColor = '#f59e0b';
        isWarning = true;
      } else if (data.isWarmingUp) {
        statusText = 'Làm nóng';
        statusColor = '#0f766e';
      }
    }

    areas.push({
      key: 'gas',
      name: 'Khí gas nhà bếp',
      icon: 'flame',
      statusText,
      statusColor,
      isAlarm,
      isWarning,
      isOffline
    });
  }

  // 2. Khóa cửa chính (Smart Door Lock)
  if (ownedOrSharedIds.has('smart-door-lock')) {
    const live = liveData['smart-door-lock'];
    const isFresh = Boolean(live?.fresh);
    const data = live?.data || {};

    let statusText = 'Đang khóa an toàn';
    let statusColor = '#10b981';
    let isAlarm = false;
    let isWarning = false;
    let isOffline = false;

    if (!hubConnected) {
      statusText = 'Mất kết nối';
      statusColor = '#94a3b8';
      isOffline = true;
    } else if (!isFresh) {
      statusText = live?.data ? 'Dữ liệu cũ' : 'Chưa có dữ liệu';
      statusColor = '#f59e0b';
      isOffline = true;
    } else if (data.alarm || data.forcedOpen) {
      statusText = 'Bị cạy mở!';
      statusColor = '#ef4444';
      isAlarm = true;
    } else if (data.heldOpen) {
      statusText = 'Mở quá lâu';
      statusColor = '#f59e0b';
      isWarning = true;
    } else if (data.doorOpen) {
      statusText = 'Đang mở';
      statusColor = '#0f766e';
    }

    areas.push({
      key: 'door',
      name: 'Khóa cửa chính',
      icon: 'lock-closed',
      statusText,
      statusColor,
      isAlarm,
      isWarning,
      isOffline
    });
  }

  // 3. Cảm biến cửa sổ (Window Sensor)
  if (ownedOrSharedIds.has('window-sensor')) {
    const live = liveData['window-sensor'];
    const isFresh = Boolean(live?.fresh);
    const data = live?.data || {};

    let statusText = 'Đang đóng an toàn';
    let statusColor = '#10b981';
    let isAlarm = false;
    let isWarning = false;
    let isOffline = false;

    if (!hubConnected) {
      statusText = 'Mất kết nối';
      statusColor = '#94a3b8';
      isOffline = true;
    } else if (!isFresh) {
      statusText = live?.data ? 'Dữ liệu cũ' : 'Chưa có dữ liệu';
      statusColor = '#f59e0b';
      isOffline = true;
    } else if (data.alarm) {
      statusText = 'Báo động cạy mở!';
      statusColor = '#ef4444';
      isAlarm = true;
    } else if (data.doorOpen) {
      statusText = 'Đang mở';
      statusColor = '#0f766e';
    }

    areas.push({
      key: 'window',
      name: 'Cửa sổ thông minh',
      icon: 'grid',
      statusText,
      statusColor,
      isAlarm,
      isWarning,
      isOffline
    });
  }

  // 4. An toàn lưới điện (Smart Plug)
  if (ownedOrSharedIds.has('smart-plug')) {
    const live = liveData['smart-plug'];
    const isFresh = Boolean(live?.fresh);
    const data = live?.data || {};

    let statusText = 'Bình thường';
    let statusColor = '#10b981';
    let isAlarm = false;
    let isWarning = false;
    let isOffline = false;

    if (!hubConnected) {
      statusText = 'Mất kết nối';
      statusColor = '#94a3b8';
      isOffline = true;
    } else if (!isFresh) {
      statusText = live?.data ? 'Dữ liệu cũ' : 'Chưa có dữ liệu';
      statusColor = '#f59e0b';
      isOffline = true;
    } else if (data.isOverloaded || data.overload) {
      statusText = 'Quá tải điện!';
      statusColor = '#ef4444';
      isAlarm = true;
    }

    areas.push({
      key: 'plug',
      name: 'An toàn lưới điện',
      icon: 'flash',
      statusText,
      statusColor,
      isAlarm,
      isWarning,
      isOffline
    });
  }

  // 5. Thùng rác thông minh (Smart Bin)
  if (ownedOrSharedIds.has('smart-bin')) {
    const live = liveData['smart-bin'];
    const isFresh = Boolean(live?.fresh);
    const data = live?.data || {};

    let statusText = 'Bình thường';
    let statusColor = '#10b981';
    let isAlarm = false;
    let isWarning = false;
    let isOffline = false;

    if (!hubConnected) {
      statusText = 'Mất kết nối';
      statusColor = '#94a3b8';
      isOffline = true;
    } else if (!isFresh) {
      statusText = live?.data ? 'Dữ liệu cũ' : 'Chưa có dữ liệu';
      statusColor = '#f59e0b';
      isOffline = true;
    } else if (typeof data.fillPercent === 'number' && data.fillPercent >= 90) {
      statusText = 'Đã đầy rác';
      statusColor = '#f59e0b';
      isWarning = true;
    }

    areas.push({
      key: 'bin',
      name: 'Mức đầy thùng rác',
      icon: 'trash',
      statusText,
      statusColor,
      isAlarm,
      isWarning,
      isOffline
    });
  }

  return areas;
}
