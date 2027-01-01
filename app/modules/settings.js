// @flow
import { loadJSON } from 'utils/storage';

const UPDATE_SETTINGS = 'budget/settings/UPDATE';

export const defaultSettings = {
  language: 'fr',
  currency: 'EUR',
  locale: 'fr-FR',
  timezone: 'Europe/Paris',
};

export type Settings = {
  language: string,
  currency: string,
  locale: string,
  timezone: string,
};

type Action = {
  type: string,
  settings: Object,
};

export const actions = {
  updateSettings: (settings: Object) => ({
    type: UPDATE_SETTINGS,
    settings,
  }),
};

export default function settingsReducer(
  state: Settings = loadJSON('budgetapp-settings', defaultSettings),
  action: Action
): Settings {
  switch (action.type) {
    case UPDATE_SETTINGS:
      return { ...state, ...action.settings };

    default:
      return state;
  }
}
