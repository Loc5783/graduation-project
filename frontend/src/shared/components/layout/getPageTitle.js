import { deviceRegistry } from '../../../modules/registry.js';
import { getDeviceDisplayName } from '../../../context/LanguageContext.jsx';

export function getPageTitle(pathname, t, lang) {
  if (pathname === '/notifications') {
    return t('notif_page_title');
  }
  if (pathname === '/activity') {
    return lang === 'en' ? 'Activity & sessions' : 'Nhật ký & phiên hoạt động';
  }
  if (pathname === '/settings/privacy') {
    return t('settings_cat_privacy');
  }
  if (pathname.startsWith('/settings')) {
    return t('nav_settings');
  }
  if (pathname === '/overview' || pathname === '/') {
    return t('nav_overview');
  }
  if (pathname.startsWith('/devices/')) {
    const devId = pathname.replace('/devices/', '').split('/')[0];
    if (devId === 'smart-bin') return t('nav_smart_bin');
    const dev = deviceRegistry.find((d) => d.id === devId);
    if (dev) {
      return getDeviceDisplayName(dev.id, t, dev.name);
    }
  }
  return t('system_name');
}
