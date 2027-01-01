import { defaultSettings } from 'modules/settings';
import formatAmount from '../formatAmount';
import { setI18nSettings } from '../i18n';

describe('formatAmount', () => {
  beforeEach(() => {
    setI18nSettings(defaultSettings);
  });

  it('formats euros with French separators', () => {
    expect(formatAmount(1234.5)).toEqual({ text: '1 234,50 €', isNegative: false });
    expect(formatAmount(-30)).toEqual({ text: '-30,00 €', isNegative: true });
  });

  it('can hide the sign', () => {
    expect(formatAmount(-30, false).text).toBe('30,00 €');
  });
});
