import settingsReducer, { actions, defaultSettings } from '../settings';

describe('settings module', () => {
  it('updates settings while preserving other values', () => {
    expect(settingsReducer(defaultSettings, actions.updateSettings({ currency: 'USD' }))).toEqual({
      ...defaultSettings,
      currency: 'USD',
    });
  });
});
