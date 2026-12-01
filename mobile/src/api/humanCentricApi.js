import { apiRequest } from './client';

export const getDailyBriefingApi = () => apiRequest('/api/daily-briefing');

export const getHouseModeApi = () => apiRequest('/api/house-mode');
export const updateHouseModeApi = (mode) =>
  apiRequest('/api/house-mode', {
    method: 'PATCH',
    body: JSON.stringify({ mode })
  });

export const explainAlertReasonApi = (alertType) =>
  apiRequest(`/api/house-mode/explain-alert?alertType=${encodeURIComponent(alertType || 'general')}`);

export const getDevicePrivacySummaryApi = (deviceId) =>
  apiRequest(`/api/my-devices/${deviceId}/privacy-summary`);

export const getAlertGuidanceApi = (type, deviceId) => {
  const query = new URLSearchParams({ type, ...(deviceId ? { deviceId } : {}) }).toString();
  return apiRequest(`/api/alerts/guidance?${query}`);
};

export const getEmergencyContactsApi = () => apiRequest('/api/alerts/emergency-contacts');
export const addEmergencyContactApi = (contact) =>
  apiRequest('/api/alerts/emergency-contacts', {
    method: 'POST',
    body: JSON.stringify(contact)
  });

export const getMaintenanceRecordsApi = (deviceId) =>
  apiRequest(`/api/my-devices/${deviceId}/maintenance`);

export const createMaintenanceRecordApi = (deviceId, data) =>
  apiRequest(`/api/my-devices/${deviceId}/maintenance`, {
    method: 'POST',
    body: JSON.stringify(data)
  });

export const updateMaintenanceStatusApi = (deviceId, id, status, technicianNotes) =>
  apiRequest(`/api/my-devices/${deviceId}/maintenance/${id}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status, technicianNotes })
  });

export const resolveMaintenanceRecordApi = (deviceId, id, ownerResolved, ownerResolutionNotes) =>
  apiRequest(`/api/my-devices/${deviceId}/maintenance/${id}/resolve`, {
    method: 'PATCH',
    body: JSON.stringify({ ownerResolved, ownerResolutionNotes })
  });

export const getAiAnomaliesApi = () => apiRequest('/api/ai/anomalies');
export const submitAnomalyFeedbackApi = (anomalyId, deviceId, feedback) =>
  apiRequest(`/api/ai/anomalies/${anomalyId}/feedback`, {
    method: 'POST',
    body: JSON.stringify({ deviceId, feedback })
  });
