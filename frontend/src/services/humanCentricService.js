import { apiRequest } from './authService.js';

// -------------------------------------------------------------
// PHẦN 1: BẢN TIN NGẮN MỖI NGÀY (DAILY BRIEFING)
// -------------------------------------------------------------
export async function getDailyBriefing(options = {}) {
  return await apiRequest('/api/daily-briefing', { method: 'GET', ...options });
}

// -------------------------------------------------------------
// PHẦN 2: CẢNH BÁO THEO HOÀN CẢNH SỐNG (HOUSE MODE)
// -------------------------------------------------------------
export async function getHouseMode(options = {}) {
  return await apiRequest('/api/house-mode', { method: 'GET', ...options });
}

export async function updateHouseMode(mode) {
  return await apiRequest('/api/house-mode', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ mode })
  });
}

export async function explainAlertReason(alertType) {
  return await apiRequest(`/api/house-mode/explain-alert?alertType=${encodeURIComponent(alertType)}`, {
    method: 'GET'
  });
}

// -------------------------------------------------------------
// PHẦN 3: QUYỀN RIÊNG TƯ DỄ HIỂU TRÊN TỪNG THIẾT BỊ
// -------------------------------------------------------------
export async function getDevicePrivacySummary(deviceId, options = {}) {
  return await apiRequest(`/api/my-devices/${deviceId}/privacy-summary`, { method: 'GET', ...options });
}

// -------------------------------------------------------------
// PHẦN 4: HƯỚNG DẪN HÀNH ĐỘNG & LIÊN HỆ KHẨN CẤP
// -------------------------------------------------------------
export async function getAlertGuidance(type, deviceId = null) {
  const query = new URLSearchParams({ type, ...(deviceId ? { deviceId } : {}) }).toString();
  return await apiRequest(`/api/alerts/guidance?${query}`, { method: 'GET' });
}

export async function getEmergencyContacts() {
  return await apiRequest('/api/alerts/emergency-contacts', { method: 'GET' });
}

export async function addEmergencyContact(contact) {
  return await apiRequest('/api/alerts/emergency-contacts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(contact)
  });
}

export async function saveEmergencyContacts(contacts) {
  return await apiRequest('/api/alerts/emergency-contacts', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ contacts })
  });
}

export async function deleteEmergencyContact(contactId) {
  return await apiRequest(`/api/alerts/emergency-contacts/${contactId}`, {
    method: 'DELETE'
  });
}

// -------------------------------------------------------------
// PHẦN 5: CHIA SẺ THEO NHU CẦU & SỔ BẢO TRÌ
// -------------------------------------------------------------
export async function getMaintenanceRecords(deviceId) {
  return await apiRequest(`/api/my-devices/${deviceId}/maintenance`, { method: 'GET' });
}

export async function createMaintenanceRecord(deviceId, data) {
  return await apiRequest(`/api/my-devices/${deviceId}/maintenance`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  });
}

export async function updateMaintenanceStatus(deviceId, id, status, technicianNotes = null) {
  return await apiRequest(`/api/my-devices/${deviceId}/maintenance/${id}/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status, technicianNotes })
  });
}

export async function resolveMaintenanceRecord(deviceId, id, ownerResolved, ownerResolutionNotes = null) {
  return await apiRequest(`/api/my-devices/${deviceId}/maintenance/${id}/resolve`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ownerResolved, ownerResolutionNotes })
  });
}

// -------------------------------------------------------------
// AI BẤT THƯỜNG CÓ GIẢI THÍCH
// -------------------------------------------------------------
export async function getAiAnomalies(options = {}) {
  return await apiRequest('/api/ai/anomalies', { method: 'GET', ...options });
}

export async function submitAnomalyFeedback(anomalyId, deviceId, feedback, notes = null) {
  return await apiRequest(`/api/ai/anomalies/${anomalyId}/feedback`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ deviceId, feedback, notes })
  });
}
