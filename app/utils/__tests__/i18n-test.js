import { defaultSettings } from 'modules/settings';
import { t, setI18nSettings } from '../i18n';

describe('i18n', () => {
  beforeEach(() => {
    setI18nSettings(defaultSettings);
  });

  it('translates to French by default', () => {
    expect(t('Settings')).toBe('Paramètres');
  });

  it('returns the original text in English', () => {
    setI18nSettings({ ...defaultSettings, language: 'en' });
    expect(t('Settings')).toBe('Settings');
  });
});
