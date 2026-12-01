export const SETTINGS_SECTIONS = [
  { id: 'appearance', icon: '🎨', titleKey: 'settings_cat_appearance', descKey: 'settings_cat_appearance_desc' },
  { id: 'account', icon: '👤', titleKey: 'settings_cat_account', descKey: 'settings_cat_account_desc' },
  { id: 'security', icon: '🛡️', titleKey: 'settings_cat_security', descKey: 'settings_cat_security_desc' },
  { id: 'notifications', icon: '🔔', titleKey: 'settings_cat_notifications', descKey: 'settings_cat_notifications_desc' },
  { id: 'admin', icon: '⚙️', titleKey: 'settings_cat_admin', descKey: 'settings_cat_admin_desc', adminOnly: true },
  { id: 'help', icon: '❓', titleKey: 'settings_cat_help', descKey: 'settings_cat_help_desc' }
];

export function getVisibleSettingsSections(currentUser) {
  const isAdmin = currentUser?.role === 'admin';
  return SETTINGS_SECTIONS.filter((section) => !section.adminOnly || isAdmin);
}
