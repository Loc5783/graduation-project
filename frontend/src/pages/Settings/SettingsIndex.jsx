import { useIsDesktop } from '../../shared/hooks/useIsDesktop.js';
import { SETTINGS_SECTIONS } from './settingsSections.js';
import AppearanceSettings from './AppearanceSettings.jsx';

export { SETTINGS_SECTIONS, useIsDesktop };

export default function SettingsIndex() {
  return <AppearanceSettings />;
}
