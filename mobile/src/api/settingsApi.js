import { apiRequest } from './client';

export const getSettingsApi = () => apiRequest('/api/settings');
export const updateSettingsApi = (group, value) => apiRequest(`/api/settings/${group}`, { method: 'PATCH', body: JSON.stringify(value) });
export const updateProfileApi = (name) => apiRequest('/api/account/profile', { method: 'PATCH', body: JSON.stringify({ name }) });
export const getSessionsApi = () => apiRequest('/api/account/sessions');
export const revokeSessionApi = (id) => apiRequest(`/api/account/sessions/${encodeURIComponent(id)}`, { method: 'DELETE' });
export const logoutAllApi = () => apiRequest('/api/account/logout-all', { method: 'POST', body: '{}' });
export const getAccountActivityApi = () => apiRequest('/api/account/activity');
